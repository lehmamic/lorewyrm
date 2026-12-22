using Microsoft.Extensions.Hosting;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence;

internal sealed class MongoMigrationRunner(IMongoDatabase database, IEnumerable<ICollectionMigration> migrations)
    : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        foreach (var migration in migrations)
        {
            await migration.MigrateAsync(database, cancellationToken);
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
