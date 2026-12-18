using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Encounters;

internal static class EncounterArticles
{
    public static bool IsNpcOf(this Article article, CampaignId campaignId) =>
        article is { IsDeleted: false, IsNpc: true } && article.Scope.CampaignId == campaignId;
}
