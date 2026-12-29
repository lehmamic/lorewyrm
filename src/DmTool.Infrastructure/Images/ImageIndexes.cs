using DmTool.Infrastructure.Persistence;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Images;

internal sealed class ImageIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        foreach (var name in new[] { GridFsImageStore.FilesCollectionName, GridFsImageStore.ChunksCollectionName })
        {
            await database.GetCollection<BsonDocument>(name).Indexes.CreateOneAsync(
                new CreateIndexModel<BsonDocument>(
                    Builders<BsonDocument>.IndexKeys.Ascending(GridFsImageStore.ExpiresAtKey),
                    new CreateIndexOptions { Name = "expires_ttl", ExpireAfter = TimeSpan.Zero }),
                cancellationToken: cancellationToken);
        }
    }
}
