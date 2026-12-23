using System.Collections.Concurrent;
using DmTool.Infrastructure.Persistence.Serialization;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoFixture : IAsyncLifetime
{
    private readonly ConcurrentBag<string> _databaseNames = [];
    private string _connectionString = string.Empty;

    public IMongoDatabase NewDatabase()
    {
        var name = MongoServer.NewDatabaseName();
        _databaseNames.Add(name);
        return new MongoClient(_connectionString).GetDatabase(name);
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
