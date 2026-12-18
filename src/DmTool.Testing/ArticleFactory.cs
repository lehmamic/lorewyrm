using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;

namespace DmTool.Testing;

public static class ArticleFactory
{
    public static Article InWorld(
        World world, string name = "Port Lantern", ArticleCategory category = ArticleCategory.Settlement, Article? parent = null, string? sourceKey = null) =>
        Article.Create(ArticleScope.OfWorld(world.Id), name, category, parent, null, WorldFactory.CreatedAt, sourceKey);

    public static Article InCampaign(
        Campaign campaign, string name = "The heist", ArticleCategory category = ArticleCategory.Plot, Article? parent = null, string? sourceKey = null) =>
        Article.Create(
            ArticleScope.OfCampaign(campaign.WorldId, campaign.Id), name, category, parent, null, WorldFactory.CreatedAt, sourceKey);
}
