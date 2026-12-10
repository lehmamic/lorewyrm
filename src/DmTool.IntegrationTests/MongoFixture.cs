using MongoDB.Driver;
using Testcontainers.MongoDb;

namespace DmTool.IntegrationTests;

public sealed class MongoFixture : IAsyncLifetime
{
    private readonly MongoDbContainer _container = new MongoDbBuilder("mongo:8").Build();

    public IMongoDatabase Database { get; private set; } = null!;

    public async ValueTask InitializeAsync()
    {
        await _container.StartAsync();

        Database = new MongoClient(_container.GetConnectionString()).GetDatabase("dmtool");
    }

    public async Task ResetAsync()
    {
        foreach (var name in await (await Database.ListCollectionNamesAsync()).ToListAsync())
        {
            await Database.DropCollectionAsync(name);
        }
    }

    public async ValueTask DisposeAsync() => await _container.DisposeAsync();
}
