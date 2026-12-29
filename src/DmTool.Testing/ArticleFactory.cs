using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Testing;

public static class ArticleFactory
{
    // The text the articles of this factory are written in.
    public static ArticleText Text(this Article article) => article.TextFor(ContentLanguage.English);

    public static void ChangeNpc(
        this Article npc, NpcTexts texts, Instant now, NpcStatblock? statblock = null, IReadOnlyList<LootItem>? loot = null)
    {
        npc.ChangeNpc(new NpcDetails(statblock, loot ?? []), now);
        npc.ChangeNpcTexts(ContentLanguage.English, texts, now);
    }

    public static Article InWorld(
        World world, string name = "Port Lantern", ArticleCategory category = ArticleCategory.Settlement, Article? parent = null, string? sourceKey = null) =>
        Article.Create(ContentLanguage.English, ArticleScope.OfWorld(world.Id), name, category, parent, null, WorldFactory.CreatedAt, sourceKey);

    public static Article InCampaign(
        Campaign campaign, string name = "The heist", ArticleCategory category = ArticleCategory.Plot, Article? parent = null, string? sourceKey = null) =>
        Article.Create(
            ContentLanguage.English, ArticleScope.OfCampaign(campaign.WorldId, campaign.Id), name, category, parent, null, WorldFactory.CreatedAt, sourceKey);
}
