using DmTool.Application.Statblocks.Queries.ListCampaignStatblocks;
using DmTool.Server.GraphQL.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.Statblocks;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignStatblockExtensions
{
    [GraphQLDescription("The campaign's own stat blocks by name. Empty for everyone but game masters.")]
    public static async Task<IReadOnlyList<StatblockModel>> GetStatblocksAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListCampaignStatblocksQuery(campaign.Id), cancellationToken)).Select(StatblockModel.From)];
}
