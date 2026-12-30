using DmTool.IntegrationTests.Api;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCompressionTests(SharedApi factory)
{
    private const int TextLength = 1_000_000;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheServerReadsFromTheDatabaseCompressed()
    {
        var client = factory.Services.GetRequiredService<IMongoClient>();
        var texts = client.GetDatabase(factory.DatabaseName).GetCollection<BsonDocument>("compressionTexts");
        await texts.InsertOneAsync(new BsonDocument("text", new string('a', TextLength)), cancellationToken: Token);
        var before = await CompressedAsync(client);

        await texts.Find(FilterDefinition<BsonDocument>.Empty).SingleAsync(Token);

        var after = await CompressedAsync(client);
        Assert.True(after.Raw - before.Raw >= TextLength, "The answer was sent uncompressed.");
        Assert.True(after.Sent - before.Sent < TextLength / 10, $"{after.Sent - before.Sent} bytes were sent.");
    }

    private static async Task<(long Raw, long Sent)> CompressedAsync(IMongoClient client)
    {
        var status = await client.GetDatabase("admin")
            .RunCommandAsync<BsonDocument>(new BsonDocument("serverStatus", 1), cancellationToken: Token);
        var compressor = status["network"]["compression"]["zstd"]["compressor"];
        return (compressor["bytesIn"].ToInt64(), compressor["bytesOut"].ToInt64());
    }
}
