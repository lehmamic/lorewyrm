using Microsoft.Extensions.Hosting;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence;

internal sealed class MongoIndexInitializer(IMongoDatabase database, IEnumerable<ICollectionIndexes> indexes)
    : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        foreach (var collection in indexes)
        {
            await collection.CreateAsync(database, cancellationToken);
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
