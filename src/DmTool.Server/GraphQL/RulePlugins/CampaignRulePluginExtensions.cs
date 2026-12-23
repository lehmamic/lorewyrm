using DmTool.Application.RulePlugins.Queries.GetCampaignRulePlugin;
using DmTool.Server.GraphQL.Campaigns;
using DmTool.Server.RulePlugins;
using Mediator;

namespace DmTool.Server.GraphQL.RulePlugins;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignRulePluginExtensions
{
    [GraphQLDescription("The highest version the client (header X-Plugin-Api) can run in the major of the campaign.")]
    public static async Task<RulePluginModel?> GetRulePluginAsync(
        [Parent] CampaignModel campaign,
        [Service] IMediator mediator,
        [Service] ClientPluginApi client,
        CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCampaignRulePluginQuery(campaign.Id, client.Compatibility), cancellationToken))
        .Plugin is { } plugin
            ? RulePluginModel.From(plugin)
            : null;

    [GraphQLDescription("True when a plugin is installed but the client (header X-Plugin-Api) supports none of its versions.")]
    public static async Task<bool> GetRulePluginNeedsClientUpdateAsync(
        [Parent] CampaignModel campaign,
        [Service] IMediator mediator,
        [Service] ClientPluginApi client,
        CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCampaignRulePluginQuery(campaign.Id, client.Compatibility), cancellationToken))
        .NeedsClientUpdate;

    public static async Task<RuleSystemUpgradeModel?> GetPendingRuleSystemUpgradeAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCampaignRulePluginQuery(campaign.Id), cancellationToken)).PendingUpgrade is { } upgrade
            ? RuleSystemUpgradeModel.From(upgrade)
            : null;
}
