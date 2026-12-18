using DmTool.Infrastructure.Persistence.Mail;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Infrastructure.Mail;

internal sealed partial class MailDispatcher(
    MongoMailOutbox outbox, IMailTransport transport, ILogger<MailDispatcher> logger) : BackgroundService
{
    public const int MaxAttempts = 8;

    public static readonly Duration Lease = Duration.FromMinutes(5);

    private static readonly TimeSpan SendTimeout = TimeSpan.FromMinutes(2);

    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(5);

    public async Task DispatchDueAsync(CancellationToken cancellationToken)
    {
        while (await outbox.ClaimDueAsync(Lease, cancellationToken) is { } mail)
        {
            await DispatchAsync(mail, cancellationToken);
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PollInterval);

        do
        {
            try
            {
                await DispatchDueAsync(stoppingToken);
            }
            catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
            {
                LogDispatchFailed(exception);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task DispatchAsync(OutgoingMailDocument mail, CancellationToken cancellationToken)
    {
        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(SendTimeout);
            await transport.SendAsync(mail.ToMessage(), timeout.Token);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            await PostponeAsync(mail, exception, cancellationToken);
            return;
        }

        // Not cancelled on shutdown, otherwise the sent mail would go out again
        await outbox.RemoveAsync(mail.Id, CancellationToken.None);
    }

    private async Task PostponeAsync(OutgoingMailDocument mail, Exception exception, CancellationToken cancellationToken)
    {
        if (mail.Attempts >= MaxAttempts)
        {
            LogGaveUp(exception, mail.Id, mail.Attempts);
            await outbox.RemoveAsync(mail.Id, cancellationToken);
            return;
        }

        LogRetrying(exception, mail.Id, mail.Attempts);
        await outbox.RetryAfterAsync(mail.Id, Duration.FromMinutes(1 << mail.Attempts), cancellationToken);
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Dispatching the mail outbox failed.")]
    private partial void LogDispatchFailed(Exception exception);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Sending mail {MailId} failed (attempt {Attempt}); retrying later.")]
    private partial void LogRetrying(Exception exception, Guid mailId, int attempt);

    [LoggerMessage(Level = LogLevel.Error, Message = "Sending mail {MailId} failed {Attempts} times; dropped.")]
    private partial void LogGaveUp(Exception exception, Guid mailId, int attempts);
}
