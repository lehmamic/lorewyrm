using DmTool.Application.Characters;
using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterCampaign")]
[GraphQLDescription("A campaign a character plays or played in. The name is null when the campaign no longer exists.")]
public sealed record CharacterCampaignModel(
    [property: ID("Campaign")] CampaignId CampaignId, string? Name, bool ViewerCanOpen)
{
    public static CharacterCampaignModel From(CharacterCampaignResponse campaign) =>
        new(Domain.Campaigns.CampaignId.From(campaign.Id), campaign.Name, campaign.ViewerCanOpen);
}
