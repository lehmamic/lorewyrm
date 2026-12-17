namespace DmTool.Domain.Articles;

public static class ArticleCategories
{
    public static bool IsCampaignOnly(ArticleCategory category) => category == ArticleCategory.Scene;

    public static bool AllowedIn(ArticleCategory category, ArticleScope scope) =>
        Enum.IsDefined(category) && (scope.IsCampaign || !IsCampaignOnly(category));
}
