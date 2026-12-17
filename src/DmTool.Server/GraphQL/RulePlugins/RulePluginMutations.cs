using DmTool.Application.RulePlugins.Commands.ConfirmRuleSystemUpgrade;
using DmTool.Domain.Campaigns;
using DmTool.Server.GraphQL.Campaigns;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.RulePlugins;

[MutationType]
internal static partial class RulePluginMutations
{
    [Error<ValidationError>]
    public static async Task<CampaignModel> ConfirmRuleSystemUpgradeAsync(
        [ID("Campaign")] CampaignId campaignId, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new ConfirmRuleSystemUpgradeCommand(campaignId), cancellationToken));
}
