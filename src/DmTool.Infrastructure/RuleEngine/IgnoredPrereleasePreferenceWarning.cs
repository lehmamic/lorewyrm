using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.RuleEngine;

internal sealed partial class IgnoredPrereleasePreferenceWarning(
    IHostEnvironment environment, ILogger<IgnoredPrereleasePreferenceWarning> logger) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        LogIgnored($"{RulePluginOptions.Section}:{nameof(RulePluginOptions.PreferPrereleases)}", environment.EnvironmentName);
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    [LoggerMessage(
        Level = LogLevel.Warning,
        Message = "The setting '{Setting}' works only in the environment Development and is ignored in {Environment}.")]
    private partial void LogIgnored(string setting, string environment);
}
