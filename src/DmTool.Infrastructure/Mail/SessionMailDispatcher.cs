using DmTool.Application.Sessions;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.Mail;

internal sealed partial class SessionMailDispatcher(
    IServiceScopeFactory scopes, ILogger<SessionMailDispatcher> logger) : BackgroundService
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(5);

    public async Task DispatchDueAsync(CancellationToken cancellationToken)
    {
        while (await DispatchNextAsync(cancellationToken))
        {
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

    private async Task<bool> DispatchNextAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();

        return await scope.ServiceProvider.GetRequiredService<SessionMailer>().SendNextDueAsync(cancellationToken);
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Dispatching the mails about sessions failed.")]
    private partial void LogDispatchFailed(Exception exception);
}
