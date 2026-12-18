using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.DescribeStatblocks;

public sealed class DescribeStatblocksQueryHandler(
    IStatblockRepository statblocks,
    StatblockAccess access,
    StatblockRules rules,
    StatblockResolver resolver,
    IAuthorizationPolicy policy)
    : IQueryHandler<DescribeStatblocksQuery, IReadOnlyList<StatblockViewResponse>>
{
    public async ValueTask<IReadOnlyList<StatblockViewResponse>> Handle(DescribeStatblocksQuery query, CancellationToken cancellationToken)
    {
        var live = (await statblocks.FindByIdsAsync(query.StatblockIds, cancellationToken))
            .Where(statblock => !statblock.IsDeleted);
        var views = new List<StatblockViewResponse>();

        foreach (var group in live.GroupBy(statblock => statblock.CampaignId))
        {
            var campaign = await access.AuthorizeAsync(
                group.Key, CampaignPermission.ViewSecrets, policy, cancellationToken);
            var ruleSet = await rules.FindAsync(campaign, cancellationToken);

            foreach (var resolved in await resolver.ResolveAsync(
                         campaign, ruleSet, [.. group], query.Locale, cancellationToken))
            {
                views.Add(new StatblockViewResponse(
                    resolved.Statblock.ToResponse(),
                    resolved.Data,
                    resolved.BaseData,
                    resolved.BaseName,
                    resolved.IsBaseAvailable,
                    ruleSet is null
                        ? null
                        : await ruleSet.SummarizeAsync(resolved.Data, query.Locale, cancellationToken)));
            }
        }

        return views;
    }
}
