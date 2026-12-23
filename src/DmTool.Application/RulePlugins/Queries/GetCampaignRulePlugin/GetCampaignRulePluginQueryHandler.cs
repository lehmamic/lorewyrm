using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.GetCampaignRulePlugin;

public sealed class GetCampaignRulePluginQueryHandler(
    ICampaignRepository campaigns,
    IRulePluginRepository plugins,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCampaignRulePluginQuery, CampaignRulePluginResponse>
{
    public async ValueTask<CampaignRulePluginResponse> Handle(
        GetCampaignRulePluginQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var (current, pending) = await plugins.ResolveForClientAsync(campaign, query.Client, cancellationToken);
        return campaign.ToCampaignRulePlugin(current, pending);
    }
}
