using DmTool.Application.Worlds;
using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Worlds;

[GraphQLName("WorldMemberCampaign")]
public sealed record WorldMemberCampaignModel([property: ID("Campaign")] CampaignId CampaignId, string Name)
{
    public static WorldMemberCampaignModel From(WorldMemberCampaignResponse campaign) =>
        new(Domain.Campaigns.CampaignId.From(campaign.Id), campaign.Name);
}
