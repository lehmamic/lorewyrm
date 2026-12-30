using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.Mail;

internal sealed partial class MissingMailConnectionWarning(ILogger<MissingMailConnectionWarning> logger) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        LogNotConfigured(InfrastructureServiceCollectionExtensions.MailConnectionName);
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    [LoggerMessage(
        Level = LogLevel.Warning,
        Message = "No connection string '{Connection}' is configured: mails stay in the outbox and are not sent.")]
    private partial void LogNotConfigured(string connection);
}
