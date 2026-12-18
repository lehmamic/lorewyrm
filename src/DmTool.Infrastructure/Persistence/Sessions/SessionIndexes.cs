using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed class SessionIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var sessions = database.GetCollection<SessionDocument>(SessionDocument.CollectionName);
        var keys = Builders<SessionDocument>.IndexKeys;

        await sessions.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<SessionDocument>(
                    keys.Ascending(session => session.CampaignId), new CreateIndexOptions { Name = "campaign" }),
                new CreateIndexModel<SessionDocument>(
                    keys.Ascending(session => session.GuestWorldId), new CreateIndexOptions { Name = "guest_world" }),
                new CreateIndexModel<SessionDocument>(
                    keys.Ascending(session => session.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
            ],
            cancellationToken);
    }
}
