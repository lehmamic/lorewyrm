using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Statblocks;

internal sealed class StatblockIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var statblocks = database.GetCollection<StatblockDocument>(StatblockDocument.CollectionName);
        var keys = Builders<StatblockDocument>.IndexKeys;

        await statblocks.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<StatblockDocument>(
                    keys.Ascending(statblock => statblock.CampaignId), new CreateIndexOptions { Name = "campaign" }),
                new CreateIndexModel<StatblockDocument>(
                    keys.Ascending(statblock => statblock.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
            ],
            cancellationToken);
    }
}
