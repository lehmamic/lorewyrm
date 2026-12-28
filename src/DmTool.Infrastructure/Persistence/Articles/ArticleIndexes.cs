using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed class ArticleIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var articles = database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName);
        var keys = Builders<ArticleDocument>.IndexKeys;

        await articles.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<ArticleDocument>(
                    keys.Ascending(article => article.WorldId).Ascending(article => article.CampaignId),
                    new CreateIndexOptions { Name = "scope" }),
                new CreateIndexModel<ArticleDocument>(
                    keys.Ascending(article => article.CampaignId).Ascending(article => article.PlayedAt),
                    new CreateIndexOptions { Name = "played" }),
                new CreateIndexModel<ArticleDocument>(
                    keys.Ascending(article => article.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
            ],
            cancellationToken);
    }
}
