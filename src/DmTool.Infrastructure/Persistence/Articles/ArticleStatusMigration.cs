using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed class ArticleStatusMigration : ICollectionMigration
{
    public Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken) =>
        database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateManyAsync(
            article => article.Status == ArticleStatusDocument.Canon,
            Builders<ArticleDocument>.Update
                .Set(article => article.Status, ArticleStatusDocument.Draft)
                .Inc(article => article.Version, 1),
            cancellationToken: cancellationToken);
}
