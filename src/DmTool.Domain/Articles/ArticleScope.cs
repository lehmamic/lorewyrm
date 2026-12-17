using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;

namespace DmTool.Domain.Articles;

public readonly record struct ArticleScope(WorldId WorldId, CampaignId? CampaignId)
{
    public bool IsCampaign => CampaignId is not null;

    public static ArticleScope OfWorld(WorldId worldId) => new(worldId, null);

    public static ArticleScope OfCampaign(WorldId worldId, CampaignId campaignId) => new(worldId, campaignId);

    public bool CanReference(ArticleScope target) =>
        target.WorldId == WorldId && (target.CampaignId is null || target.CampaignId == CampaignId);
}
