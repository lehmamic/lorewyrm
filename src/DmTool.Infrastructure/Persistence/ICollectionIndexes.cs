using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence;

internal interface ICollectionIndexes
{
    Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken);
}
