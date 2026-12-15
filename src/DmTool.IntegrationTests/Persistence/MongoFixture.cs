using DmTool.Infrastructure.Persistence.Serialization;
using MongoDB.Driver;
using Testcontainers.MongoDb;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoFixture : IAsyncLifetime
{
    private readonly MongoDbContainer _container = new MongoDbBuilder("mongo:8").Build();

    public IMongoDatabase NewDatabase() =>
        new MongoClient(_container.GetConnectionString()).GetDatabase($"dmtool-{Guid.NewGuid():N}");

    public async ValueTask InitializeAsync()
    {
        MongoSerialization.Register();
        await _container.StartAsync();
    }

    public ValueTask DisposeAsync() => _container.DisposeAsync();
}
