namespace DmTool.Domain.Articles;

public static class ArticleCategoryOrder
{
    private static readonly ArticleCategory[][] Groups =
    [
        [ArticleCategory.Plot, ArticleCategory.Scene, ArticleCategory.SessionReport, ArticleCategory.Prose, ArticleCategory.Conflict],
        [ArticleCategory.Geography, ArticleCategory.Country, ArticleCategory.Settlement, ArticleCategory.Building],
        [
            ArticleCategory.Person, ArticleCategory.Organisation, ArticleCategory.Military, ArticleCategory.Formation,
            ArticleCategory.Species, ArticleCategory.Culture, ArticleCategory.Profession, ArticleCategory.Title,
        ],
        [ArticleCategory.Religion, ArticleCategory.Deity, ArticleCategory.Myth, ArticleCategory.Tradition, ArticleCategory.Language],
        [
            ArticleCategory.Item, ArticleCategory.Material, ArticleCategory.Vehicle, ArticleCategory.Technology,
            ArticleCategory.Spell, ArticleCategory.NaturalLaw, ArticleCategory.Condition, ArticleCategory.Document,
        ],
        [ArticleCategory.General],
    ];

    // The place among siblings that nobody has ordered, the same as in the tree of the app.
    public static int TreeRank(this ArticleCategory category) => Array.FindIndex(Groups, group => group.Contains(category));
}
