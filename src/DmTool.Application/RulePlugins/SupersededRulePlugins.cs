using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Migrations;
using DmTool.Domain.RulePlugins;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.RulePlugins;

public sealed partial class SupersededRulePlugins(
    IRulePluginRepository plugins,
    IPublishedStudioRepository studios,
    MigrationRuns migrationRuns,
    PluginUpdatePolicy updates,
    IClock clock,
    ILogger<SupersededRulePlugins> logger)
{
    internal async Task<IReadOnlyList<SupersededRulePlugin>> ListAsync(
        IReadOnlyCollection<RulePlugin> installed, CancellationToken cancellationToken)
    {
        var replacements = PluginUpdatePolicy.SupersededReleases(installed);
        if (replacements.Count == 0)
        {
            return [];
        }

        var studio = await studios.FindAsync(cancellationToken);
        var superseded = new List<SupersededRulePlugin>(replacements.Count);
        foreach (var line in replacements.GroupBy(replacement => replacement.By))
        {
            var isMigrated = await migrationRuns.IsInstallFinishedAsync(CurrentOf(line.Key, installed), cancellationToken);
            superseded.AddRange(line.Select(replacement => new SupersededRulePlugin(
                replacement, StateOf(replacement.Plugin, installed, studio, isMigrated), studio?.Version)));
        }

        return superseded;
    }

    internal async Task RemoveAsync(CancellationToken cancellationToken)
    {
        try
        {
            var installed = await plugins.ListAsync(cancellationToken);
            foreach (var superseded in await ListAsync(installed, cancellationToken))
            {
                if (superseded.State == SupersededPluginState.Removable)
                {
                    await RemoveAsync(superseded.Replacement, cancellationToken);
                }
                else if (superseded.State == SupersededPluginState.WaitsForMigration)
                {
                    await migrationRuns.EnsureForInstallAsync(
                        CurrentOf(superseded.Replacement.By, installed), cancellationToken);
                }
            }
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            LogCleanupFailed(exception);
        }
    }

    internal async Task RemovePrereleasesAsync(RulePlugin by, CancellationToken cancellationToken)
    {
        try
        {
            var installed = await plugins.ListBySystemAsync(by.Manifest.SystemId, cancellationToken);
            foreach (var replacement in PluginUpdatePolicy.SupersededPrereleases(installed, by))
            {
                await RemoveAsync(replacement, cancellationToken);
            }
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            LogCleanupFailed(exception);
        }
    }

    private static SupersededPluginState StateOf(
        RulePlugin plugin, IReadOnlyCollection<RulePlugin> installed, PublishedStudio? studio, bool isMigrated)
    {
        if (studio?.Compatibility is not { } compatibility)
        {
            return SupersededPluginState.StudioUnknown;
        }

        if (PluginUpdatePolicy.IsHighestReleaseFor(compatibility, plugin, installed))
        {
            return SupersededPluginState.KeptForStudio;
        }

        return isMigrated ? SupersededPluginState.Removable : SupersededPluginState.WaitsForMigration;
    }

    // Characters are migrated to a preferred prerelease and not to the newest release.
    private RulePlugin CurrentOf(RulePlugin newestRelease, IEnumerable<RulePlugin> installed)
    {
        var systemId = newestRelease.Manifest.SystemId;
        return updates.Resolve(
            installed.Where(plugin => plugin.Manifest.SystemId == systemId),
            newestRelease.Manifest.Version.MajorLine) ?? newestRelease;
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

    [LoggerMessage(Level = LogLevel.Error, Message = "The replaced versions of the rule plugins could not be determined.")]
    private partial void LogCleanupFailed(Exception exception);
}
