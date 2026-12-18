using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.DeriveStats;

public sealed class DeriveStatsQueryHandler(
    ICampaignRepository campaigns,
    IRulePluginRepository plugins,
    CharacterRuleEngine engine,
    IAuthorizationPolicy policy)
    : IQueryHandler<DeriveStatsQuery, RuleResultResponse>
{
    public async ValueTask<RuleResultResponse> Handle(DeriveStatsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        campaign.EnsureSameSystem(query.Character);

        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var session = await engine.OpenAsync(campaign, plugin, cancellationToken);
        return await session.InvokeAsync(
            PluginOperation.DeriveStats,
            (RulePluginSchemas.CharacterDraft, query.Character),
            RulePluginSchemas.DerivedStats,
            0,
            query.Locale,
            cancellationToken);
    }
}
