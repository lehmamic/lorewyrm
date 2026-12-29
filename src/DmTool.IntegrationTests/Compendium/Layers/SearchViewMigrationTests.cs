using DmTool.Domain.Compendium;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.Compendium.Migration;
using DmTool.IntegrationTests.Persistence;
using MongoDB.Bson;
using MongoDB.Driver;
using MongoDB.Driver.Core.Configuration;
using MongoDB.Driver.Core.Events;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Compendium.Layers;

public sealed class SearchViewMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private const string First = "dnd-2024:spell:first";
    private const string Second = "dnd-2024:spell:second";
    private const string OnlyInTheBook = "dnd-2024:spell:only-in-the-book";

    private readonly IMongoDatabase _database = mongo.NewDatabase();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private IMongoCollection<BsonDocument> Entries =>
        _database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName);

    [Fact]
    public async Task ViewsFromBeforeTheCompletionGetThePartsOfTheSrd()
    {
        var complete = await SaveAsync();
        await ForgetTheSrdAsync(First, Second);
        Assert.NotEqual(complete, await ReadAsync());

        await MigrateAsync();

        Assert.Equal(complete, await ReadAsync());
    }

    [Fact]
    public async Task AnInterruptedRunIsCompletedAndAnotherOneWritesNothing()
    {
        var complete = await SaveAsync();
        await ForgetTheSrdAsync(Second);
        var updates = 0;
        var watched = Watch(cluster => cluster.Subscribe<CommandStartedEvent>(command => updates += command.CommandName == "update" ? 1 : 0));

        await MigrateAsync(watched);
        Assert.Equal(1, updates);
        Assert.Equal(complete, await ReadAsync());

        await MigrateAsync(watched);
        Assert.Equal(1, updates);
        Assert.Equal(complete, await ReadAsync());
    }

    [Fact]
    public async Task AnImportThatWritesDuringTheRunWins()
    {
        await SaveAsync();
        await ForgetTheSrdAsync(First);
        var imported = Builders<BsonDocument>.Update.Set("searchViews.0.tags", new BsonArray { "imported" });
        var watched = Watch(cluster => cluster.Subscribe<CommandSucceededEvent>(command =>
        {
            if (command.CommandName == "find")
            {
                Entries.UpdateOne(Builders<BsonDocument>.Filter.Eq("_id", First), imported, cancellationToken: Token);
            }
        }));

        await MigrateAsync(watched);

        Assert.Equal(["imported"], (await ReadAsync())[First]["searchViews"][0]["tags"].AsBsonArray.Select(tag => tag.AsString));
    }

    private IMongoDatabase Watch(Action<ClusterBuilder> configure)
    {
        var settings = _database.Client.Settings.Clone();
        settings.ClusterConfigurator = configure;
        return new MongoClient(settings).GetDatabase(_database.DatabaseNamespace.DatabaseName);
    }

    private async Task<Dictionary<string, BsonDocument>> SaveAsync()
    {
        var srd = SrdLayer(tags: ["fire"], data: """{"xp":5}""", facets: [new EntryFacet("xp", "5")]);
        var book = Layer(name: Text("Ember Dart"));
        await new MongoCompendiumRepository(_database).SaveAsync(
            [Layered(First, srd, book), Layered(Second, book, srd), Layered(OnlyInTheBook, book)], Token);
        return await ReadAsync();
    }

    private async Task ForgetTheSrdAsync(params string[] ids)
    {
        foreach (var id in ids)
        {
            await Entries.UpdateOneAsync(
                Builders<BsonDocument>.Filter.Eq("_id", id),
                Builders<BsonDocument>.Update
                    .Unset("searchViews.0.completedData")
                    .Unset("searchViews.0.name.de")
                    .Set("searchViews.0.tags", new BsonArray())
                    .Set("searchViews.0.facetValues", new BsonArray()),
                cancellationToken: Token);
        }
    }

    private async Task<Dictionary<string, BsonDocument>> ReadAsync() =>
        (await Entries.Find(Builders<BsonDocument>.Filter.Empty).ToListAsync(Token))
        .ToDictionary(document => document["_id"].AsString, StringComparer.Ordinal);

    private Task MigrateAsync(IMongoDatabase? database = null) => new SearchViewMigration().MigrateAsync(database ?? _database, Token);
}
