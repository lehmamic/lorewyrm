using DmTool.IntegrationTests.Persistence;
using MongoDB.Driver;
using Testcontainers.MongoDb;

[assembly: AssemblyFixture(typeof(MongoServer))]

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoServer : IAsyncDisposable
{
    private static readonly Lazy<Task<MongoDbContainer>> Container = new(StartContainerAsync);

    public static async Task<string> StartAsync() => (await Container.Value).GetConnectionString();

    public static string NewDatabaseName() => $"dmtool-{Guid.NewGuid():N}";

    public static async Task DropAsync(string databaseName) =>
        await new MongoClient(await StartAsync()).DropDatabaseAsync(databaseName);

    public async ValueTask DisposeAsync()
    {
        if (Container.IsValueCreated)
        {
            await (await Container.Value).DisposeAsync();
        }
    }

    private static async Task<MongoDbContainer> StartContainerAsync()
    {
        var container = new MongoDbBuilder("mongo:8").Build();
        await container.StartAsync();
        return container;
    }
}
