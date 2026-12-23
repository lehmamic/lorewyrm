using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.RulePlugins;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.RulePlugins;

public sealed partial class RulePluginInstaller(IRulePluginRepository plugins, IClock clock, ILogger<RulePluginInstaller> logger)
{
    internal async Task<RulePluginInstallation> PrepareAsync(
        InstallRulePluginCommand command, CancellationToken cancellationToken)
    {
        var (manifest, canRun, problems) = InstallRulePluginValidator.Validate(command);
        if (manifest is null)
        {
            return new RulePluginInstallation(manifest, canRun, problems, Installed: null, Removed: null, Conflict: null);
        }

        var id = RulePluginId.For(manifest.SystemId, manifest.Version);
        if (await plugins.FindByIdAsync(id, cancellationToken) is { } installed)
        {
            var conflict = installed.HasSameContent(command.Manifest, command.Script, command.Pack)
                ? null
                : $"The rule plugin {id} is already installed with other content. Publish a new version instead.";
            return new RulePluginInstallation(manifest, canRun, problems, installed, Removed: null, conflict);
        }

        if (await plugins.FindRemovedAsync(id, cancellationToken) is { } removed)
        {
            return removed.HasSameContent(command.Manifest, command.Script, command.Pack)
                ? new RulePluginInstallation(manifest, canRun, problems, Installed: null, removed, Conflict: null)
                : new RulePluginInstallation(
                    manifest,
                    canRun,
                    problems,
                    Installed: null,
                    Removed: null,
                    $"The rule plugin {id} was installed with other content and replaced by {removed.ReplacedBy}. "
                    + "Publish a new version instead.");
        }

        return new RulePluginInstallation(manifest, canRun, problems, Installed: null, Removed: null, Conflict: null);
    }

    internal async Task<InstallRulePluginResponse> InstallAsync(
        InstallRulePluginCommand command, CancellationToken cancellationToken)
    {
        var installation = await PrepareAsync(command, cancellationToken);
        if (installation.Manifest is not { } manifest || installation.Problems.Count > 0)
        {
            throw new RulePluginRejectedException(installation.Problems);
        }

        if (installation.Conflict is { } conflict)
        {
            throw new PackageConflictException([conflict]);
        }

        if (installation.Removed is { } removed)
        {
            return new InstallRulePluginResponse(removed.Id.Value, Plugin: null, Installed: false);
        }

        var plugin = installation.Installed;
        if (plugin is null)
        {
            plugin = RulePlugin.Install(manifest, command.Manifest, command.Script, command.Pack, clock.GetCurrentInstant());
            await plugins.AddAsync(plugin, cancellationToken);
        }

        await RemoveSupersededAsync(plugin, cancellationToken);

        return new InstallRulePluginResponse(plugin.Id.Value, plugin.ToResponse(), Installed: installation.Installed is null);
    }

    private async Task RemoveSupersededAsync(RulePlugin plugin, CancellationToken cancellationToken)
    {
        try
        {
            var installed = await plugins.ListBySystemAsync(plugin.Manifest.SystemId, cancellationToken);
            foreach (var replacement in PluginUpdatePolicy.Superseded(installed, plugin))
            {
                await RemoveAsync(replacement, cancellationToken);
            }
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            LogCleanupFailed(exception, plugin.Id.Value);
        }
    }

    private async Task RemoveAsync(RulePluginReplacement replacement, CancellationToken cancellationToken)
    {
        try
        {
            await plugins.RemoveAsync(RemovedRulePlugin.From(replacement, clock.GetCurrentInstant()), cancellationToken);
            LogRemoved(replacement.Plugin.Id.Value, replacement.By.Id.Value);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            LogRemoveFailed(exception, replacement.Plugin.Id.Value, replacement.By.Id.Value);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Rule plugin {PluginId} was deleted, {ReplacedBy} replaces it.")]
    private partial void LogRemoved(string pluginId, string replacedBy);

    [LoggerMessage(Level = LogLevel.Error, Message = "Rule plugin {PluginId}, replaced by {ReplacedBy}, could not be deleted.")]
    private partial void LogRemoveFailed(Exception exception, string pluginId, string replacedBy);

    [LoggerMessage(Level = LogLevel.Error, Message = "The versions that rule plugin {PluginId} replaces could not be determined.")]
    private partial void LogCleanupFailed(Exception exception, string pluginId);
}
