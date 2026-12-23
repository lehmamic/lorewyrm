using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Statblocks;

internal sealed class StatblockStateVersionMigration : ICollectionMigration
{
    public async Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var statblocks = database.GetCollection<StatblockDocument>(StatblockDocument.CollectionName);
        var former = await statblocks
            .Find(statblock => statblock.StateVersion == null)
            .Project(statblock => new { statblock.Id, statblock.Version })
            .ToListAsync(cancellationToken);

        if (former.Count == 0)
        {
            return;
        }

        await statblocks.BulkWriteAsync(
            former.Select(document => new UpdateOneModel<StatblockDocument>(
                Builders<StatblockDocument>.Filter.Where(
                    statblock => statblock.Id == document.Id && statblock.Version == document.Version),
                Builders<StatblockDocument>.Update
                    .Set(statblock => statblock.StateVersion, FormerStateVersion.Value)
                    .Set(statblock => statblock.Version, (document.Version ?? 0) + 1))),
            new BulkWriteOptions { IsOrdered = false },
            cancellationToken);
    }
}
