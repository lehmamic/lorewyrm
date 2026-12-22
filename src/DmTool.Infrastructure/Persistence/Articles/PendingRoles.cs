using DmTool.Domain.Articles;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed class PendingRoles
{
    private readonly IReadOnlyDictionary<ArticleId, string> _names;

    private PendingRoles(IReadOnlyDictionary<ArticleId, string> names) => _names = names;

    public static async Task<PendingRoles> LoadAsync(
        IMongoCollection<ArticleDocument> articles,
        IReadOnlyList<ArticleDocument> documents,
        CancellationToken cancellationToken)
    {
        var ids = documents.Select(document => document.PendingRole).OfType<ArticleId>().Distinct().ToArray();

        if (ids.Length == 0)
        {
            return new PendingRoles(new Dictionary<ArticleId, string>());
        }

        var titles = await articles
            .Find(article => ids.Contains(article.Id))
            .Project(article => new { article.Id, article.Name })
            .ToListAsync(cancellationToken);

        return new PendingRoles(titles.ToDictionary(title => title.Id, title => title.Name));
    }

    public string? Of(ArticleDocument document) =>
        document.PendingRole is { } id ? _names.GetValueOrDefault(id) : null;
}
