using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed class CharacterIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var characters = database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName);
        var keys = Builders<CharacterDocument>.IndexKeys;

        await characters.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<CharacterDocument>(
                    keys.Ascending(character => character.CampaignId), new CreateIndexOptions { Name = "campaign" }),
                new CreateIndexModel<CharacterDocument>(
                    keys.Ascending(character => character.OwnerId), new CreateIndexOptions { Name = "owner" }),
                new CreateIndexModel<CharacterDocument>(
                    keys.Ascending(character => character.AvatarImageId),
                    new CreateIndexOptions { Name = "avatar_image", Sparse = true }),
                new CreateIndexModel<CharacterDocument>(
                    keys.Ascending(character => character.CoverImageId),
                    new CreateIndexOptions { Name = "cover_image", Sparse = true }),
                new CreateIndexModel<CharacterDocument>(
                    keys.Ascending(character => character.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
            ],
            cancellationToken);
    }
}
