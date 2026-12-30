using System.Globalization;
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

    // Depth first and with the siblings sorted as in the tree of the app.
    public static IReadOnlyList<Article> DescendantsOf(
        Article article, IReadOnlyDictionary<ArticleId, Article> live, ContentLanguage reader)
    {
        var names = StringComparer.Create(
            CultureInfo.CurrentCulture,
            CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace | CompareOptions.NumericOrdering);
        var children = live.Values.ToLookup(child => child.EffectiveParentId(live));
        var seen = new HashSet<ArticleId> { article.Id };
        var descendants = new List<Article>();
        Visit(article.Id);

        return descendants;

        void Visit(ArticleId parentId)
        {
            var siblings = children[parentId]
                .OrderBy(child => child.Order ?? int.MaxValue)
                .ThenBy(child => child.Category.TreeRank())
                .ThenBy(child => child.TextFor(reader).Name, names)
                .ThenBy(child => child.Id.Value);

            foreach (var child in siblings.Where(child => seen.Add(child.Id)))
            {
                descendants.Add(child);
                Visit(child.Id);
            }
        }
    }
}
