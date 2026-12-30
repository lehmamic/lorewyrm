using DmTool.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCompressionTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private const int TextLength = 1_000_000;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheServerReadsFromTheDatabaseCompressed()
    {
        var builder = Host.CreateEmptyApplicationBuilder(new HostApplicationBuilderSettings());
        builder.Configuration[$"ConnectionStrings:{InfrastructureServiceCollectionExtensions.DatabaseConnectionName}"] =
            await MongoServer.StartAsync();
        builder.AddInfrastructure();
        await using var services = builder.Services.BuildServiceProvider();
        var client = services.GetRequiredService<IMongoClient>();
        var texts = client.GetDatabase(mongo.NewDatabase().DatabaseNamespace.DatabaseName).GetCollection<BsonDocument>("texts");
        await texts.InsertOneAsync(new BsonDocument("text", new string('a', TextLength)), cancellationToken: Token);
        var before = await SavedBytesAsync(client);

        await texts.Find(FilterDefinition<BsonDocument>.Empty).SingleAsync(Token);

        Assert.InRange(await SavedBytesAsync(client) - before, TextLength * 0.9, double.MaxValue);
    }

    // Counts for the whole database server, so tests that run at the same time can only add to it
    private static async Task<long> SavedBytesAsync(IMongoClient client)
    {
        var status = await client.GetDatabase("admin")
            .RunCommandAsync<BsonDocument>(new BsonDocument("serverStatus", 1), cancellationToken: Token);
        var compressor = status["network"]["compression"]["zstd"]["compressor"];
        return compressor["bytesIn"].ToInt64() - compressor["bytesOut"].ToInt64();
    }
}
