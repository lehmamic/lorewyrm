using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Encounters;

internal sealed class EncounterIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var encounters = database.GetCollection<EncounterDocument>(EncounterDocument.CollectionName);
        var keys = Builders<EncounterDocument>.IndexKeys;

        await encounters.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<EncounterDocument>(
                    keys.Ascending(encounter => encounter.CampaignId), new CreateIndexOptions { Name = "campaign" }),
                new CreateIndexModel<EncounterDocument>(
                    keys.Ascending(encounter => encounter.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
            ],
            cancellationToken);
    }
}
