using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Characters;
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
    ILogger<MigrationRunExecutor> logger)
{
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
            var plugin = await plugins.ResolveMajorAsync(run.SystemId, run.Target.MajorLine, cancellationToken);
            if (plugin?.Manifest.Version != run.Target)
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
            return true;
        }
    }

    private async Task MigrateCharacterAsync(
        CharacterId id, MigrationRun run, RulePlugin plugin, CancellationToken cancellationToken)
    {
        if (await characters.FindByIdAsync(id, cancellationToken) is not { } character
            || !character.NeedsMigrationTo(run.Target))
        {
            return;
        }

        var campaign = character.CampaignId is { } campaignId
            ? await FindLiveAsync(campaignId, cancellationToken)
            : null;
        var isConfirmedByOwner = run.Trigger == MigrationTrigger.CharacterUpgrade && campaign is null;
        if (!isConfirmedByOwner
            && (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin?.Manifest.Version != run.Target)
        {
            return;
        }

        var migration = await characterMigrator.PrepareAsync(character, campaign, plugin, cancellationToken);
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
            : await campaigns.ListIdsByRuleSystemAsync(run.SystemId, run.Target.MajorLine, cancellationToken);
        var staleCharacters = await characters.ListMigrationCandidatesAsync(
            run.SystemId, run.CampaignId, run.Target, cancellationToken);
        var staleStatblocks = await statblocks.ListMigrationCandidatesAsync(campaignIds, run.Target, cancellationToken);

        return
        [
            .. staleCharacters
                .Where(candidate => IsOpen(candidate.StateVersion, candidate.Hold, run.Target))
                .Select(candidate => MigrationSubject.Of(candidate.Id)),
            .. staleStatblocks
                .Where(candidate => IsOpen(candidate.StateVersion, candidate.Hold, run.Target))
                .Select(candidate => MigrationSubject.Of(candidate.Id)),
        ];
    }

    private static bool IsOpen(PluginVersion stateVersion, MigrationHold? hold, PluginVersion target) =>
        stateVersion < target && (hold?.Allows(target) ?? true);

    [LoggerMessage(Level = LogLevel.Error, Message = "{Kind} {SubjectId} was skipped by the migration run {Run}.")]
    private partial void LogSkipped(Exception exception, MigrationSubjectKind kind, Guid subjectId, string run);
}
