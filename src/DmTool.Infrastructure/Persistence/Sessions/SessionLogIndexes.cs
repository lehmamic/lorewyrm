using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed class SessionLogIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var logs = database.GetCollection<SessionLogDocument>(SessionLogDocument.CollectionName);
        var keys = Builders<SessionLogDocument>.IndexKeys;

        await logs.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<SessionLogDocument>(
                    keys.Ascending(log => log.SessionId), new CreateIndexOptions { Name = "session" }),
                new CreateIndexModel<SessionLogDocument>(
                    keys.Ascending(log => log.CampaignId), new CreateIndexOptions { Name = "campaign" }),
                new CreateIndexModel<SessionLogDocument>(
                    keys.Ascending(log => log.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
            ],
            cancellationToken);
    }
}
