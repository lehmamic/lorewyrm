using DmTool.Application.Authorization;
using DmTool.Application.Campaigns.Queries.GetCampaign;
using DmTool.Application.Campaigns.Queries.GetCampaignMembership;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.Campaigns;

[Node]
[ObjectType<CampaignModel>]
internal static partial class CampaignNode
{
    [NodeResolver]
    public static async Task<CampaignModel?> GetCampaignAsync(
        CampaignId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return CampaignModel.From(await mediator.Send(new GetCampaignQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }

    public static async Task<CampaignMembershipModel> GetMembershipAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CampaignMembershipModel.From(await mediator.Send(new GetCampaignMembershipQuery(campaign.Id), cancellationToken));
}
