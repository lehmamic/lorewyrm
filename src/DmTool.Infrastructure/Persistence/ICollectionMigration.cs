using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence;

internal interface ICollectionMigration
{
    Task MigrateAsync(IMongoDatabase database, CancellationToken cancellationToken);
}
