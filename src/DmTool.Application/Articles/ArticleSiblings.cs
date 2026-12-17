using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

internal static class ArticleSiblings
{
    public static ArticleId? EffectiveParentId(this Article article, IReadOnlyDictionary<ArticleId, Article> live) =>
        article.ParentId is { } parentId && live.ContainsKey(parentId) ? parentId : null;

    public static IReadOnlyList<ArticleId> AncestorsOf(Article article, IReadOnlyDictionary<ArticleId, Article> live)
    {
        var ancestors = new List<ArticleId>();
        var current = article.EffectiveParentId(live);

        while (current is { } id && !ancestors.Contains(id))
        {
            ancestors.Add(id);
            current = live[id].EffectiveParentId(live);
        }

        return ancestors;
    }
}
