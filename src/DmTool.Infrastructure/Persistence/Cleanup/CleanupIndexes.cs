using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Cleanup;

internal sealed class CleanupIndexes : ICollectionIndexes
{
    public Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var keys = Builders<CleanedUpItemDocument>.IndexKeys;
        return database.GetCollection<CleanedUpItemDocument>(CleanedUpItemDocument.CollectionName).Indexes.CreateManyAsync(
            [
                new CreateIndexModel<CleanedUpItemDocument>(
                    keys.Ascending(item => item.CleanupId), new CreateIndexOptions { Name = "cleanup" }),
                new CreateIndexModel<CleanedUpItemDocument>(
                    keys.Ascending(item => item.ExpiresAt),
                    new CreateIndexOptions { Name = "expires_ttl", ExpireAfter = TimeSpan.Zero }),
            ],
            cancellationToken);
    }
}
