using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Mail;

// Assumes a single server replica: a second one would send the same mail twice.
internal sealed partial class MailDispatcher(
    IMongoDatabase database,
    IMailTransport transport,
    IClock clock,
    ILogger<MailDispatcher> logger) : BackgroundService
{
    public const int MaxAttempts = 8;

    private const int BatchSize = 20;

    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(5);

    private readonly IMongoCollection<OutgoingMail> _mails =
        database.GetCollection<OutgoingMail>(MongoMailOutbox.CollectionName);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PollInterval);

        do
        {
            try
            {
                await DispatchDueAsync(stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                LogDispatchFailed(exception);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task DispatchDueAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant().ToDateTimeUtc();

        var due = await _mails
            .Find(mail => mail.NextAttemptAt <= now)
            .SortBy(mail => mail.NextAttemptAt)
            .Limit(BatchSize)
            .ToListAsync(cancellationToken);

        foreach (var mail in due)
        {
            try
            {
                await transport.SendAsync(mail, cancellationToken);

                await _mails.DeleteOneAsync(pending => pending.Id == mail.Id, cancellationToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                var attempts = mail.Attempts + 1;

                if (attempts >= MaxAttempts)
                {
                    LogGaveUp(exception, mail.Id, attempts);
                    await _mails.DeleteOneAsync(pending => pending.Id == mail.Id, cancellationToken);
                }
                else
                {
                    LogRetrying(exception, mail.Id, attempts);
                    await _mails.UpdateOneAsync(
                        pending => pending.Id == mail.Id,
                        Builders<OutgoingMail>.Update
                            .Set(pending => pending.Attempts, attempts)
                            .Set(pending => pending.NextAttemptAt, now.AddMinutes(Math.Pow(2, attempts))),
                        cancellationToken: cancellationToken);
                }
            }
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Dispatching the mail outbox failed.")]
    private partial void LogDispatchFailed(Exception exception);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Sending mail {MailId} failed (attempt {Attempt}); retrying later.")]
    private partial void LogRetrying(Exception exception, Guid mailId, int attempt);

    [LoggerMessage(Level = LogLevel.Error, Message = "Sending mail {MailId} failed {Attempt} times; dropped.")]
    private partial void LogGaveUp(Exception exception, Guid mailId, int attempt);
}
