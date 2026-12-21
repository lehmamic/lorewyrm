using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Worlds;

internal sealed class WorldIndexes : ICollectionIndexes
{
    public static readonly TimeSpan DeletedRetention = TimeSpan.FromDays(30);

    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var worlds = database.GetCollection<WorldDocument>(WorldDocument.CollectionName);
        var keys = Builders<WorldDocument>.IndexKeys;

        await worlds.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<WorldDocument>(keys.Ascending(world => world.Owner), new CreateIndexOptions { Name = "owner" }),
                new CreateIndexModel<WorldDocument>(
                    keys.Ascending(world => world.Contributors), new CreateIndexOptions { Name = "contributors" }),
                new CreateIndexModel<WorldDocument>(
                    keys.Ascending(world => world.Readers), new CreateIndexOptions { Name = "readers", Sparse = true }),
                new CreateIndexModel<WorldDocument>(
                    keys.Ascending(world => world.Appearance.CoverImageId),
                    new CreateIndexOptions { Name = "cover_image", Sparse = true }),
                new CreateIndexModel<WorldDocument>(
                    keys.Ascending("invitations.token"), new CreateIndexOptions { Name = "invitations_token", Sparse = true }),
                new CreateIndexModel<WorldDocument>(
                    keys.Ascending("invitations.userId"), new CreateIndexOptions { Name = "invitations_user", Sparse = true }),
                new CreateIndexModel<WorldDocument>(
                    keys.Ascending("invitations.email"), new CreateIndexOptions { Name = "invitations_email", Sparse = true }),
                new CreateIndexModel<WorldDocument>(
                    keys.Ascending(world => world.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = DeletedRetention }),
            ],
            cancellationToken);
    }
}
