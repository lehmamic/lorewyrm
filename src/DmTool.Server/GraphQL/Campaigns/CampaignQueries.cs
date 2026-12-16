using DmTool.Application.Campaigns.Queries.ListMyCampaigns;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.Campaigns;

[ExtendObjectType<Query>]
internal static partial class CampaignQueries
{
    public static async Task<IReadOnlyList<CampaignModel>> GetMyCampaignsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListMyCampaignsQuery(), cancellationToken)).Select(CampaignModel.From)];

    public static Task<CampaignModel?> GetCampaignAsync(
        [ID("Campaign")] CampaignId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CampaignNode.GetCampaignAsync(id, mediator, cancellationToken);
}
