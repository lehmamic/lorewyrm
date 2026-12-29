using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class EntryReplacementIndexes : ICollectionIndexes
{
    public Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken) =>
        database.GetCollection<EntryReplacementClaimDocument>(EntryReplacementClaimDocument.CollectionName)
            .Indexes.CreateOneAsync(
                new CreateIndexModel<EntryReplacementClaimDocument>(
                    Builders<EntryReplacementClaimDocument>.IndexKeys.Ascending(claim => claim.SystemId),
                    new CreateIndexOptions { Name = "system" }),
                cancellationToken: cancellationToken);
}
