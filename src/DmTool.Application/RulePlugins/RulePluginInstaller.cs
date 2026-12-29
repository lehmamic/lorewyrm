using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Migrations;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.RulePlugins;

public sealed partial class RulePluginInstaller(
    IRulePluginRepository plugins,
    MigrationRuns migrationRuns,
    FacetRefresh facets,
    IClock clock,
    ILogger<RulePluginInstaller> logger)
{
    internal async Task<RulePluginInstallation> PrepareAsync(
        InstallRulePluginCommand command, CancellationToken cancellationToken)
    {
        var (manifest, canRun, problems) = InstallRulePluginValidator.Validate(command);
        var installation = new RulePluginInstallation(manifest, canRun, problems);
        if (manifest is null)
        {
            return installation;
        }

        var id = RulePluginId.For(manifest.SystemId, manifest.Version);
        if (await plugins.FindByIdAsync(id, cancellationToken) is { } installed)
        {
            installation = installation with { Installed = installed };
            if (installed.HasSameContent(command.Manifest, command.Script, command.Pack))
            {
                return installation;
            }

            return manifest.Version.IsDevelopment
                ? installation with { ReplacesContent = true }
                : installation with
                {
                    Conflict = $"The rule plugin {id} is already installed with other content. Publish a new version instead.",
                };
        }

        if (await plugins.FindRemovedAsync(id, cancellationToken) is not { } removed)
        {
            return installation;
        }

        if (removed.HasSameContent(command.Manifest, command.Script, command.Pack))
        {
            return installation with { Removed = removed };
        }

        return manifest.Version.IsDevelopment
            ? installation
            : installation with
            {
                Conflict = $"The rule plugin {id} was installed with other content and "
                    + (removed.ReplacedBy is { } newer ? $"replaced by {newer}. " : "deleted. ")
                    + "Publish a new version instead.",
            };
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

        var cause = new ReplacementCause(manifest.SystemId.Value, manifest.Version.Value);
        if (installation.Removed is { } removed)
        {
            await migrationRuns.EnsureForReplacementsAsync(manifest.SystemId, cause, cancellationToken);
            await facets.RunAsync(manifest.SystemId, cancellationToken);
            return new InstallRulePluginResponse(removed.Id.Value, Plugin: null, Installed: false);
        }

        var isUnchanged = installation is { Installed: not null, ReplacesContent: false };
        var plugin = isUnchanged
            ? installation.Installed!
            : RulePlugin.Install(manifest, command.Manifest, command.Script, command.Pack, clock.GetCurrentInstant());
        if (installation.ReplacesContent)
        {
            await plugins.ReplaceAsync(plugin, cancellationToken);
        }
        else if (!isUnchanged)
        {
            await plugins.AddAsync(plugin, cancellationToken);
        }

        await migrationRuns.EnsureForReplacementsAsync(manifest.SystemId, cause, cancellationToken);
        await migrationRuns.EnsureForInstallAsync(plugin, cancellationToken);
        await RemoveSupersededAsync(plugin, cancellationToken);
        await facets.RunAsync(manifest.SystemId, cancellationToken);

        return new InstallRulePluginResponse(plugin.Id.Value, plugin.ToResponse(), Installed: !isUnchanged);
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
            var claims = PluginPackEntrySource.Of(replacement.Plugin).Claims;
            await plugins.RemoveAsync(
                RemovedRulePlugin.From(replacement, claims, clock.GetCurrentInstant()), cancellationToken);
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
