using System.Diagnostics;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using Mediator;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.RuleEngine;

internal sealed partial class RulePluginStartup(
    IServiceScopeFactory scopes,
    IRulePluginBundleSource bundles,
    IRuleEngine engine,
    ILogger<RulePluginStartup> logger)
    : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        var watch = Stopwatch.StartNew();
        var available = await bundles.ListAsync(cancellationToken);
        if (available.Count == 0)
        {
            return;
        }

        await using var scope = scopes.CreateAsyncScope();
        var sender = scope.ServiceProvider.GetRequiredService<ISender>();

        foreach (var bundle in available)
        {
            try
            {
                var result = await sender.Send(
                    new InstallRulePluginCommand(bundle.Manifest, bundle.Script, bundle.Pack), cancellationToken);
                LogInstalled(result.Plugin.Id, result.Installed);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                LogInstallFailed(exception, bundle.Name);
            }
        }

        var installedIn = watch.Elapsed;
        watch.Restart();

        var latest = (await scope.ServiceProvider.GetRequiredService<IRulePluginRepository>().ListAsync(cancellationToken))
            .GroupBy(plugin => plugin.Manifest.SystemId)
            .Select(group => group.MaxBy(plugin => plugin.Manifest.Version)!)
            .Select(plugin => new RulePluginScript(
                plugin.Manifest.SystemId.Value, plugin.Manifest.Version.Value, plugin.Manifest.Api.Value, plugin.Script))
            .ToArray();

        var warmedUp = await WarmUpAsync(latest, cancellationToken);

        LogReady(available.Count, installedIn.TotalMilliseconds, warmedUp, watch.Elapsed.TotalMilliseconds);
    }

    internal async Task<int> WarmUpAsync(IEnumerable<RulePluginScript> plugins, CancellationToken cancellationToken)
    {
        var warmedUp = 0;
        foreach (var plugin in plugins)
        {
            try
            {
                await engine.WarmUpAsync([plugin], cancellationToken);
                warmedUp++;
            }
            catch (RuleEngineException exception)
            {
                LogWarmUpFailed(exception, exception.PluginId);
            }
        }

        return warmedUp;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    [LoggerMessage(Level = LogLevel.Information, Message = "Rule plugin {PluginId}: installed {Installed}.")]
    private partial void LogInstalled(string pluginId, bool installed);

    [LoggerMessage(Level = LogLevel.Error, Message = "The bundled rule plugin {Bundle} could not be installed.")]
    private partial void LogInstallFailed(Exception exception, string bundle);

    [LoggerMessage(Level = LogLevel.Error, Message = "The warm-up of rule plugin {PluginId} failed.")]
    private partial void LogWarmUpFailed(Exception exception, string pluginId);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Rule plugins ready: {Bundles} bundle(s) checked in {InstallMs:F1} ms, {WarmedUp} warmed up in {WarmUpMs:F1} ms.")]
    private partial void LogReady(int bundles, double installMs, int warmedUp, double warmUpMs);
}
