using System.Collections.Concurrent;
using DmTool.Infrastructure.Persistence.Serialization;
using MongoDB.Driver;
using MongoDB.Driver.Core.Configuration;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoFixture : IAsyncLifetime
{
    private readonly ConcurrentBag<string> _databaseNames = [];
    private string _connectionString = string.Empty;

    public IMongoDatabase NewDatabase(Action<ClusterBuilder>? observe = null)
    {
        var name = MongoServer.NewDatabaseName();
        _databaseNames.Add(name);
        var settings = MongoClientSettings.FromConnectionString(_connectionString);
        settings.ClusterConfigurator = observe;
        return new MongoClient(settings).GetDatabase(name);
    }

    public async ValueTask InitializeAsync()
    {
        MongoSerialization.Register();
        _connectionString = await MongoServer.StartAsync();
    }

    public async ValueTask DisposeAsync()
    {
        foreach (var name in _databaseNames)
        {
            await MongoServer.DropAsync(name);
        }
    }
}
