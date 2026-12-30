using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Migrations;

public sealed class MigrationRuns(
    IMigrationRunRepository repository,
    RulePluginSelection plugins,
    EntryReplacementCatalog replacements,
    IClock clock)
{
    public static readonly Duration Lease = Duration.FromMinutes(2);

    private const int MaxAttempts = 3;

    internal async Task EnsureForInstallAsync(RulePlugin plugin, CancellationToken cancellationToken)
    {
        var (systemId, version) = (plugin.Manifest.SystemId, plugin.Manifest.Version);
        var current = await plugins.ResolveMajorAsync(systemId, version.MajorLine, cancellationToken);
        if (current?.Manifest.Version == version)
        {
            await repository.AddIfMissingAsync(
                MigrationRun.ForInstall(systemId, version, clock.GetCurrentInstant()), cancellationToken);
        }
    }

    internal async Task<bool> IsInstallFinishedAsync(RulePlugin plugin, CancellationToken cancellationToken) =>
        await repository.FindByKeyAsync(
                MigrationRun.InstallKey(plugin.Manifest.SystemId, plugin.Manifest.Version), cancellationToken)
            is { Status: MigrationRunStatus.Completed or MigrationRunStatus.Reverted };

    internal async Task EnsureForReplacementsAsync(
        RuleSystemId systemId, ReplacementCause cause, CancellationToken cancellationToken)
    {
        replacements.Invalidate();
        var effective = new HashSet<EntryReplacement>(
            (await replacements.LoadAsync(systemId, plugin: null, cancellationToken)).Effective);
        foreach (var plugin in await plugins.ResolveEveryMajorAsync(systemId, cancellationToken))
        {
            effective.UnionWith((await replacements.LoadAsync(systemId, plugin, cancellationToken)).Effective);
        }

        foreach (var earlier in await repository.ListReplacementRunsAsync(systemId, cancellationToken))
        {
            effective.ExceptWith(earlier.Replacements);
        }

        if (effective.Count > 0)
        {
            await repository.AddIfMissingAsync(
                MigrationRun.ForReplacements(systemId, [.. effective], cause, clock.GetCurrentInstant()),
                cancellationToken);
        }
    }

    internal async Task<MigrationRun> EnsureForChoiceAsync(
        RuleSystemId systemId,
        IReadOnlyList<EntryReplacement> pairs,
        ReplacementCause cause,
        CancellationToken cancellationToken)
    {
        var unfinished = (await repository.ListReplacementRunsAsync(systemId, cancellationToken))
            .FirstOrDefault(run => run is { IsChosenReplacement: true, IsMigrating: true } && pairs.ToHashSet().SetEquals(run.Replacements));
        if (unfinished is not null)
        {
            return unfinished;
        }

        var run = MigrationRun.ForChosenReplacement(systemId, pairs, cause, clock.GetCurrentInstant());
        await repository.AddIfMissingAsync(run, cancellationToken);
        return run;
    }

    internal Task EnsureForCampaignAsync(Campaign campaign, RulePlugin plugin, CancellationToken cancellationToken) =>
        repository.AddIfMissingAsync(
            MigrationRun.ForCampaign(
                campaign.Id, campaign.RuleSystemId, plugin.Manifest.Version, clock.GetCurrentInstant()),
            cancellationToken);

    internal async Task<MigrationRun> JoinAsync(
        MigrationTrigger trigger,
        MigrationSubject subject,
        CampaignId? campaignId,
        RuleSystemId systemId,
        PluginVersion target,
        CancellationToken cancellationToken)
    {
        if (trigger == MigrationTrigger.Opened
            && await FindOpenAsync(campaignId, systemId, target, cancellationToken) is { } open)
        {
            return open;
        }

        var own = MigrationRun.ForSubject(
            trigger, subject, campaignId, systemId, target, Lease, clock.GetCurrentInstant());

        return await repository.AddIfMissingAsync(own, cancellationToken)
            ? own
            : await repository.FindByKeyAsync(own.Key, cancellationToken) ?? own;
    }

    internal Task RecordAsync(MigrationItem item, CancellationToken cancellationToken) =>
        repository.SaveItemAsync(item, cancellationToken);

    internal Task<MigrationItem?> FindItemAsync(
        MigrationRunId runId, MigrationSubject subject, CancellationToken cancellationToken) =>
        repository.FindItemAsync(runId, subject, cancellationToken);

    internal Task ResetItemAsync(
        MigrationRunId runId, MigrationSubject subject, MigrationItem? former, CancellationToken cancellationToken) =>
        former is null
            ? repository.DeleteItemAsync(runId, subject, cancellationToken)
            : repository.SaveItemAsync(former, cancellationToken);

    internal async Task LeaveAsync(MigrationRun joined, CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < MaxAttempts; attempt++)
        {
            if (await repository.FindByIdAsync(joined.Id, cancellationToken) is not { } run)
            {
                return;
            }

            try
            {
                if (run is { IsMigrating: true, Subject: not null })
                {
                    await FinishAsync(run, cancellationToken);
                }
                else if (run.BackupsUntil is { } until)
                {
                    await repository.SetExpiryAsync(run.Id, until, cancellationToken);
                    run.Recount(await CountAsync(run, cancellationToken));
                    await repository.UpdateAsync(run, cancellationToken);
                }

                return;
            }
            catch (ConcurrentChangeException)
            {
            }
        }
    }

    internal async Task FinishAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        run.Finish(await CountAsync(run, cancellationToken), clock.GetCurrentInstant());

        // Before the run, because items without an expiry would stay forever after a crash
        await repository.SetExpiryAsync(run.Id, run.BackupsUntil, cancellationToken);
        await repository.UpdateAsync(run, cancellationToken);
    }

    internal async Task FinishTakingBackAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        run.FinishTakingBack(await CountAsync(run, cancellationToken), clock.GetCurrentInstant());
        await repository.SetExpiryAsync(run.Id, run.BackupsUntil, cancellationToken);
        await repository.UpdateAsync(run, cancellationToken);
    }

    internal async Task BeginAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        run.Begin();
        run.ExtendLease(clock.GetCurrentInstant() + Lease);
        await repository.UpdateAsync(run, cancellationToken);
    }

    internal async Task KeepLeaseAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();
        if (run.LeasedUntil is { } until && until - now > Lease / 2)
        {
            return;
        }

        run.ExtendLease(now + Lease);
        await repository.UpdateAsync(run, cancellationToken);
    }

    private async Task<MigrationRun?> FindOpenAsync(
        CampaignId? campaignId, RuleSystemId systemId, PluginVersion target, CancellationToken cancellationToken)
    {
        if (campaignId is { } id
            && await repository.FindByKeyAsync(MigrationRun.CampaignKey(id, target), cancellationToken)
                is { IsMigrating: true } campaignRun)
        {
            return campaignRun;
        }

        return await repository.FindByKeyAsync(MigrationRun.InstallKey(systemId, target), cancellationToken)
            is { IsMigrating: true } installRun
            ? installRun
            : null;
    }

    private async Task<MigrationCounts> CountAsync(MigrationRun run, CancellationToken cancellationToken) =>
        (await repository.CountItemsAsync([run.Id], cancellationToken)).GetValueOrDefault(run.Id) ?? new MigrationCounts();
}
