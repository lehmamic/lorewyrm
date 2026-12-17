using DmTool.Application.RulePlugins.Queries.GetCampaignRulePlugin;
using DmTool.Server.GraphQL.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.RulePlugins;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignRulePluginExtensions
{
    public static async Task<RulePluginModel?> GetRulePluginAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCampaignRulePluginQuery(campaign.Id), cancellationToken)).Plugin is { } plugin
            ? RulePluginModel.From(plugin)
            : null;

    public static async Task<RuleSystemUpgradeModel?> GetPendingRuleSystemUpgradeAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCampaignRulePluginQuery(campaign.Id), cancellationToken)).PendingUpgrade is { } upgrade
            ? RuleSystemUpgradeModel.From(upgrade)
            : null;
}
