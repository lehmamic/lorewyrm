using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Cleanup;
using DmTool.Domain.Cleanups;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Cleanup;

internal sealed class MongoCleanupJournal(IMongoDatabase database) : ICleanupJournal
{
    private readonly IMongoCollection<CleanedUpItemDocument> _items =
        database.GetCollection<CleanedUpItemDocument>(CleanedUpItemDocument.CollectionName);

    public Task AddAsync(StartedCleanup cleanup, CleanedUpItem item, CancellationToken cancellationToken) =>
        _items.InsertOneAsync(CleanedUpItemDocument.From(cleanup, item), cancellationToken: cancellationToken);

    public async Task<JournaledCleanup?> FindAsync(CleanupId id, CancellationToken cancellationToken)
    {
        var documents = await _items.Find(item => item.CleanupId == id).ToListAsync(cancellationToken);
        return documents.Count == 0
            ? null
            : new JournaledCleanup(documents[0].StartedAt, [.. documents.Select(document => document.ToItem())]);
    }

    public Task DeleteAsync(CleanupId id, CancellationToken cancellationToken) =>
        _items.DeleteManyAsync(item => item.CleanupId == id, cancellationToken);
}
