using NodaTime;

namespace DmTool.Domain.Articles;

public static class ArticleOrder
{
    public static IReadOnlyList<Article> Arrange(
        IReadOnlyCollection<Article> siblings, IReadOnlyCollection<ArticleId> orderedIds, Instant now)
    {
        var byId = siblings.ToDictionary(article => article.Id);

        if (orderedIds.Count != byId.Count
            || orderedIds.Distinct().Count() != byId.Count
            || !orderedIds.All(byId.ContainsKey))
        {
            throw new DomainException("The order must list exactly the articles that belong to the same parent.");
        }

        var ordered = orderedIds.Select(id => byId[id]).ToList();

        for (var index = 0; index < ordered.Count; index++)
        {
            ordered[index].MoveTo(index, now);
        }

        return ordered;
    }
}
