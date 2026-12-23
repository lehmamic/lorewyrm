using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Migrations;
using NodaTime;

namespace DmTool.Application.Migrations;

public sealed class MigrationRunResponses(
    IMigrationRunRepository repository, ICampaignRepository campaigns, RuleSystemDirectory ruleSystems, IClock clock)
{
    internal async Task<IReadOnlyList<MigrationRunResponse>> CreateAsync(
        IReadOnlyList<MigrationRun> runs, CancellationToken cancellationToken)
    {
        MigrationRunId[] uncounted = [.. runs.Where(run => run.Counts is null).Select(run => run.Id)];
        var counts = uncounted.Length == 0
            ? new Dictionary<MigrationRunId, MigrationCounts>()
            : await repository.CountItemsAsync(uncounted, cancellationToken);
        CampaignId[] campaignIds = [.. runs.Select(run => run.CampaignId).OfType<CampaignId>().Distinct()];
        var names = campaignIds.Length == 0
            ? []
            : (await campaigns.FindByIdsAsync(campaignIds, cancellationToken))
                .ToDictionary(campaign => campaign.Id, campaign => campaign.Name);
        var systems = await ruleSystems.LoadAsync(cancellationToken);
        var now = clock.GetCurrentInstant();

        return
        [
            .. runs.Select(run => new MigrationRunResponse(
                run.Id.Value,
                run.SystemId.Value,
                systems.Describe(run.SystemId).Name,
                run.Target?.Value ?? run.Cause!.Version,
                run.Trigger,
                run.Status,
                run.CampaignId is { } id ? names.GetValueOrDefault(id) : null,
                run.Counts ?? counts.GetValueOrDefault(run.Id) ?? new MigrationCounts(),
                run.CreatedAt,
                run.FinishedAt,
                run.BackupsUntil,
                run.RevertedAt,
                run.CanBeTakenBack(now),
                [.. run.Replacements.Select(pair => new EntryReplacementResponse(pair.From.Value, pair.To.Value))],
                run.Cause?.Name)),
        ];
    }
}
