using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed class CharacterSecretIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var secrets = database.GetCollection<CharacterSecretDocument>(CharacterSecretDocument.CollectionName);
        var keys = Builders<CharacterSecretDocument>.IndexKeys;

        await secrets.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<CharacterSecretDocument>(
                    keys.Ascending(secret => secret.CharacterId), new CreateIndexOptions { Name = "character" }),
                new CreateIndexModel<CharacterSecretDocument>(
                    keys.Ascending(secret => secret.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
                new CreateIndexModel<CharacterSecretDocument>(
                    keys.Ascending(secret => secret.CharacterDeletedAt),
                    new CreateIndexOptions { Name = "character_deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
            ],
            cancellationToken);
    }
}
