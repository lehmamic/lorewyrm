using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.ResolveRoll;

public sealed class ResolveRollQueryHandler(
    ICampaignRepository campaigns,
    IRulePluginRepository plugins,
    CharacterRuleEngine engine,
    IAuthorizationPolicy policy)
    : IQueryHandler<ResolveRollQuery, RuleResultResponse>
{
    public async ValueTask<RuleResultResponse> Handle(ResolveRollQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        if (query.Request.TryGetProperty("character", out var character))
        {
            campaign.EnsureSameSystem(character);
        }

        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var session = await engine.OpenAsync(campaign, plugin, cancellationToken);
        return await session.InvokeAsync(
            PluginOperation.ResolveRoll,
            (RulePluginSchemas.RollRequest, query.Request),
            RulePluginSchemas.RollResult,
            query.Seed,
            query.Locale,
            cancellationToken);
    }
}
