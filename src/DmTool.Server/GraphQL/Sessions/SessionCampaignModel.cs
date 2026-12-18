using DmTool.Application.Sessions;
using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionCampaign")]
public sealed record SessionCampaignModel([property: ID("Campaign")] CampaignId CampaignId, string Name)
{
    public static SessionCampaignModel From(SessionReferenceResponse campaign) =>
        new(Domain.Campaigns.CampaignId.From(campaign.Id), campaign.Name);
}
