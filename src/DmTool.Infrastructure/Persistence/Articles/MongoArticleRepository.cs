using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed class MongoArticleRepository(IMongoDatabase database) : IArticleRepository
{
    private readonly IMongoCollection<ArticleDocument> _articles =
        database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName);

    public async Task<Article?> FindByIdAsync(ArticleId id, CancellationToken cancellationToken)
    {
        var document = await _articles.Find(article => article.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document is null ? null : (await ToArticlesAsync([document], cancellationToken))[0];
    }

    public async Task<IReadOnlyList<Article>> ListByScopeAsync(ArticleScope scope, CancellationToken cancellationToken)
    {
        var documents = await _articles
            .Find(article => article.DeletedAt == null
                             && article.WorldId == scope.WorldId
                             && article.CampaignId == scope.CampaignId)
            .ToListAsync(cancellationToken);

        return await ToArticlesAsync(documents, cancellationToken);
    }

    public async Task<IReadOnlyList<Article>> ListByIdsAsync(
        IReadOnlyCollection<ArticleId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var wanted = ids.ToArray();
        var documents = await _articles.Find(article => wanted.Contains(article.Id)).ToListAsync(cancellationToken);

        return await ToArticlesAsync(documents, cancellationToken);
    }

    public async Task<IReadOnlyList<Article>> ListPlayedAtAsync(
        CampaignId campaignId, Instant playedAt, CancellationToken cancellationToken)
    {
        var documents = await _articles
            .Find(article => article.CampaignId == campaignId && article.PlayedAt == playedAt)
            .ToListAsync(cancellationToken);

        return await ToArticlesAsync(documents, cancellationToken);
    }

    public Task AddAsync(Article article, CancellationToken cancellationToken) =>
        _articles.InsertOneAsync(ArticleDocument.From(article), cancellationToken: cancellationToken);

    public async Task UpdateAsync(Article article, CancellationToken cancellationToken)
    {
        var loaded = article.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _articles.ReplaceOneAsync(
            document => document.Id == article.Id && document.Version == loaded,
            ArticleDocument.From(article) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        article.MarkSaved(next);
    }

    public async Task UpdateOrdersAsync(IReadOnlyList<Article> articles, Instant now, CancellationToken cancellationToken)
    {
        if (articles.Count == 0)
        {
            return;
        }

        var update = Builders<ArticleDocument>.Update;
        var writes = articles
            .Select(article => new UpdateOneModel<ArticleDocument>(
                Builders<ArticleDocument>.Filter.Where(document => document.Id == article.Id),
                update
                    .Set(document => document.Order, article.Order)
                    .Set(document => document.UpdatedAt, now)
                    .Inc(document => document.Version, 1)))
            .ToList<WriteModel<ArticleDocument>>();

        await _articles.BulkWriteAsync(writes, cancellationToken: cancellationToken);
    }

    private async Task<IReadOnlyList<Article>> ToArticlesAsync(
        IReadOnlyList<ArticleDocument> documents, CancellationToken cancellationToken)
    {
        var roles = await PendingRoles.LoadAsync(_articles, documents, cancellationToken);
        return [.. documents.Select(document => document.ToArticle(roles.Of(document)))];
    }
}
