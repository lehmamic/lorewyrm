using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Application.Statblocks;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Migrations;

public sealed partial class StatblockMigrator(
    IStatblockRepository statblocks,
    RulePluginSelection plugins,
    IRuleEngine engine,
    CharacterRuleEngine ruleEngine,
    ICompendiumSourceAccess sourceAccess,
    MigrationRuns runs,
    IClock clock,
    ILogger<StatblockMigrator> logger)
{
    private const int MaxAttempts = 3;

    internal async Task<Statblock> LoadMigratedAsync(
        Statblock statblock, Campaign campaign, CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < MaxAttempts; attempt++)
        {
            try
            {
                await MigrateAsync(statblock, campaign, run: null, cancellationToken);
                return statblock;
            }
            catch (ConcurrentChangeException)
            {
                statblock = await statblocks.LoadLiveAsync(statblock.Id, cancellationToken);
            }
        }

        return statblock;
    }

    internal async Task<IReadOnlyList<Statblock>> LoadMigratedAsync(
        IReadOnlyCollection<Statblock> targets, Campaign campaign, CancellationToken cancellationToken)
    {
        if (targets.Count == 0)
        {
            return [];
        }

        var plugin = await plugins.ResolveMajorAsync(campaign.RuleSystemId, campaign.RuleSystemMajor, cancellationToken);
        var migrated = new List<Statblock>(targets.Count);
        foreach (var statblock in targets)
        {
            migrated.Add(plugin is not null && statblock.NeedsMigrationTo(plugin.Manifest.Version)
                ? await LoadMigratedAsync(statblock, campaign, cancellationToken)
                : statblock);
        }

        return migrated;
    }

    internal async Task MigrateAsync(
        Statblock statblock, Campaign campaign, MigrationRun? run, CancellationToken cancellationToken)
    {
        var plugin = await plugins.ResolveMajorAsync(campaign.RuleSystemId, campaign.RuleSystemMajor, cancellationToken);
        if (plugin is null
            || !statblock.NeedsMigrationTo(plugin.Manifest.Version)
            || (run is not null && run.Target != plugin.Manifest.Version))
        {
            return;
        }

        var reading = new MigrationReading(ruleEngine.StoredEntries, WithBooksOfCaller: false);
        var migration = await PrepareAsync(statblock, campaign, plugin, reading, cancellationToken);
        await ApplyAsync(statblock, campaign, migration, run, cancellationToken);
    }

    internal async Task<StatblockMigration> PrepareAsync(
        Statblock statblock,
        Campaign campaign,
        RulePlugin plugin,
        MigrationReading reading,
        CancellationToken cancellationToken)
    {
        var target = plugin.Manifest.Version;

        try
        {
            if (!await engine.HasHookAsync(plugin.ToScript(), PluginOperation.MigrateStatblock, cancellationToken))
            {
                return new StatblockMigration(target, MigrationResultKind.StateKept);
            }

            var before = JsonNode.Parse(statblock.Data);
            var request = new JsonObject { ["data"] = before!.DeepClone(), ["fromVersion"] = statblock.StateVersion.Value };
            var access = await sourceAccess.GetForOwnerAsync(owner: null, campaign, cancellationToken);
            var session = ruleEngine.Open(
                (campaign.RuleSystemId, campaign.RuleSystemMajor), plugin, access, reading.Entries);
            var result = (await session.InvokeAsync(
                PluginOperation.MigrateStatblock,
                (RulePluginSchemas.MigrateStatblockRequest, JsonSerializer.SerializeToElement(request)),
                RulePluginSchemas.StatblockData,
                seed: 0,
                LocalizedText.Fallback,
                cancellationToken)).Result;
            StatblockDefinition.Find(plugin.Pack)?.EnsureValid(result);

            if (JsonNode.DeepEquals(before, JsonObject.Create(result)))
            {
                return new StatblockMigration(target, MigrationResultKind.StateKept);
            }

            var data = result.GetRawText();
            return data.Length <= Statblock.DataMaxLength
                ? new StatblockMigration(target, MigrationResultKind.Migrated, new StatblockBackup(data, target))
                : throw new InvalidInputException($"The migrated stat block exceeds {Statblock.DataMaxLength} characters.");
        }
        catch (Exception exception) when (exception is RuleEngineException or InvalidInputException or JsonException)
        {
            LogFailed(exception, statblock.Id.Value, statblock.StateVersion.Value, target.Value);
            return new StatblockMigration(target, MigrationResultKind.Failed, Message: exception.Message);
        }
    }

    private async Task ApplyAsync(
        Statblock statblock,
        Campaign campaign,
        StatblockMigration migration,
        MigrationRun? run,
        CancellationToken cancellationToken)
    {
        if (migration.Kind == MigrationResultKind.StateKept)
        {
            statblock.KeepDataFor(migration.Target);
            await statblocks.UpdateAsync(statblock, cancellationToken);
            return;
        }

        var joined = run ?? await runs.JoinAsync(
            MigrationTrigger.Opened,
            MigrationSubject.Of(statblock.Id),
            campaign.Id,
            campaign.RuleSystemId,
            migration.Target,
            cancellationToken);

        var item = Change(statblock, migration, joined);
        var hasBackup = item.Outcome == MigrationOutcome.Migrated;
        if (hasBackup)
        {
            // Before the stat block, so that no change is ever stored without its backup
            await runs.RecordAsync(item, cancellationToken);
        }

        try
        {
            await statblocks.UpdateAsync(statblock, cancellationToken);
        }
        catch (ConcurrentChangeException) when (run is null)
        {
            // The recorded item has no expiry, and nobody else sets it when the run has already finished
            await runs.LeaveAsync(joined, cancellationToken);
            throw;
        }

        if (!hasBackup)
        {
            // After the stat block, so that it never replaces the backup of a faster attempt
            await runs.RecordAsync(item, cancellationToken);
        }

        if (run is null)
        {
            await runs.LeaveAsync(joined, cancellationToken);
        }
    }

    private MigrationItem Change(Statblock statblock, StatblockMigration migration, MigrationRun run)
    {
        if (migration.Migrated is { } migrated)
        {
            var backup = StatblockBackup.Of(statblock);
            statblock.Migrate(migrated);
            return MigrationItem.Migrated(run.Id, backup, statblock);
        }

        statblock.HoldMigration(new MigrationHold(
            migration.Target, MigrationHoldReason.Failed, clock.GetCurrentInstant(), run.Id));
        return new MigrationItem(
            run.Id, MigrationSubject.Of(statblock.Id), MigrationOutcome.Failed, statblock.Name, migration.Message);
    }

    [LoggerMessage(
        Level = LogLevel.Warning,
        Message = "Stat block {StatblockId} could not be migrated from {FromVersion} to {ToVersion}; it keeps its data.")]
    private partial void LogFailed(Exception exception, Guid statblockId, string fromVersion, string toVersion);
}
