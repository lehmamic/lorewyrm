using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Characters;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Migrations;

public sealed partial class MigrationRunExecutor(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    IStatblockRepository statblocks,
    RulePluginSelection plugins,
    CharacterRules rules,
    CharacterMigrator characterMigrator,
    StatblockMigrator statblockMigrator,
    MigrationRuns runs,
    EntryReplacementCatalog replacements,
    ILogger<MigrationRunExecutor> logger)
{
    internal const string NotMigrated = "It could not be converted. The log of the server says why.";

    private const int MaxPasses = 3;

    public async Task ExecuteAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        await runs.BeginAsync(run, cancellationToken);

        for (var pass = 0; pass < MaxPasses; pass++)
        {
            if (await MigrateAllAsync(run, cancellationToken))
            {
                break;
            }
        }

        await runs.FinishAsync(run, cancellationToken);
    }

    private async Task<bool> MigrateAllAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        var isComplete = true;
        foreach (var subject in await ListSubjectsAsync(run, cancellationToken))
        {
            var plugin = await plugins.ResolveMajorAsync(run.SystemId, run.RequireTarget().MajorLine, cancellationToken);
            if (plugin?.Manifest.Version != run.RequireTarget())
            {
                return true;
            }

            await runs.KeepLeaseAsync(run, cancellationToken);
            isComplete &= await TryMigrateAsync(subject, run, plugin, cancellationToken);
        }

        return isComplete;
    }

    private async Task<bool> TryMigrateAsync(
        MigrationSubject subject, MigrationRun run, RulePlugin plugin, CancellationToken cancellationToken)
    {
        try
        {
            await (subject.Kind == MigrationSubjectKind.Character
                ? MigrateCharacterAsync(CharacterId.From(subject.Id), run, plugin, cancellationToken)
                : MigrateStatblockAsync(StatblockId.From(subject.Id), run, cancellationToken));
            return true;
        }
        catch (ConcurrentChangeException)
        {
            return false;
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogSkipped(exception, subject.Kind, subject.Id, run.Key);
            await RecordSkippedAsync(subject, run, cancellationToken);
            return true;
        }
    }

    private async Task RecordSkippedAsync(MigrationSubject subject, MigrationRun run, CancellationToken cancellationToken)
    {
        // An item that is already there can hold the only backup
        if (await runs.FindItemAsync(run.Id, subject, cancellationToken) is not null)
        {
            return;
        }

        await runs.RecordAsync(
            new MigrationItem(
                run.Id, subject, MigrationOutcome.Failed, await FindNameAsync(subject, cancellationToken), NotMigrated),
            cancellationToken);
    }

    // The document itself can be what cannot be read
    private async Task<string?> FindNameAsync(MigrationSubject subject, CancellationToken cancellationToken)
    {
        try
        {
            return subject.Kind == MigrationSubjectKind.Character
                ? (await characters.FindByIdAsync(CharacterId.From(subject.Id), cancellationToken))?.Name
                : (await statblocks.FindByIdAsync(StatblockId.From(subject.Id), cancellationToken))?.Name;
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }

    private async Task MigrateCharacterAsync(
        CharacterId id, MigrationRun run, RulePlugin plugin, CancellationToken cancellationToken)
    {
        if (await characters.FindByIdAsync(id, cancellationToken) is not { } character
            || !character.NeedsMigrationTo(run.RequireTarget()))
        {
            return;
        }

        var campaign = character.CampaignId is { } campaignId
            ? await FindLiveAsync(campaignId, cancellationToken)
            : null;
        var isConfirmedByOwner = run.Trigger == MigrationTrigger.CharacterUpgrade && campaign is null;
        if (!isConfirmedByOwner
            && (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin?.Manifest.Version != run.RequireTarget())
        {
            return;
        }

        (await replacements.LoadAsync(run.SystemId, plugin, cancellationToken)).ApplyTo(character);
        var migration = await characterMigrator.PrepareAsync(
            character, campaign, plugin, characterMigrator.StoredReading, cancellationToken);
        await characterMigrator.ApplyAsync(character, migration, run.Trigger, run, cancellationToken);
    }

    private async Task MigrateStatblockAsync(StatblockId id, MigrationRun run, CancellationToken cancellationToken)
    {
        if (await statblocks.FindByIdAsync(id, cancellationToken) is { } statblock
            && await FindLiveAsync(statblock.CampaignId, cancellationToken) is { } campaign)
        {
            await statblockMigrator.MigrateAsync(statblock, campaign, run, cancellationToken);
        }
    }

    private async Task<Campaign?> FindLiveAsync(CampaignId id, CancellationToken cancellationToken) =>
        await campaigns.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } live ? live : null;

    private async Task<IReadOnlyList<MigrationSubject>> ListSubjectsAsync(
        MigrationRun run, CancellationToken cancellationToken)
    {
        if (run.Subject is { } subject)
        {
            return [subject];
        }

        var campaignIds = run.CampaignId is { } campaignId
            ? [campaignId]
            : await campaigns.ListIdsByRuleSystemAsync(run.SystemId, run.RequireTarget().MajorLine, cancellationToken);
        var staleCharacters = await characters.ListMigrationCandidatesAsync(
            run.SystemId, run.CampaignId, run.RequireTarget(), cancellationToken);
        var staleStatblocks = await statblocks.ListMigrationCandidatesAsync(campaignIds, run.RequireTarget(), cancellationToken);

        return
        [
            .. staleCharacters
                .Where(candidate => candidate.StateVersion < run.RequireTarget() && !candidate.Refused.Refuses(run.RequireTarget()))
                .Select(candidate => MigrationSubject.Of(candidate.Id)),
            .. staleStatblocks
                .Where(candidate => candidate.StateVersion < run.RequireTarget()
                                    && !(candidate.Hold?.Refuses(run.RequireTarget()) ?? false))
                .Select(candidate => MigrationSubject.Of(candidate.Id)),
        ];
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "{Kind} {SubjectId} was skipped by the migration run {Run}.")]
    private partial void LogSkipped(Exception exception, MigrationSubjectKind kind, Guid subjectId, string run);
}
