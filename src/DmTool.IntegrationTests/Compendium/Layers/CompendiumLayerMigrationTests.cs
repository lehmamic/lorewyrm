using DmTool.Domain.Compendium;
using DmTool.Infrastructure.Persistence;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.Compendium.Migration;
using DmTool.IntegrationTests.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Compendium.Layers;

public sealed class CompendiumLayerMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private const string Toad = "dnd-2024:monster:cave-toad";
    private const string Veil = "dnd-2024:spell:frost-veil";

    private static readonly Instant Imported = Instant.FromUtc(2026, 1, 2, 3, 4, 5);

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly RecordingLogger _log = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private IMongoCollection<BsonDocument> Entries =>
        _database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName);

    private IMongoCollection<BsonDocument> Packs =>
        _database.GetCollection<BsonDocument>(ContentPackDocument.CollectionName);

    [Fact]
    public async Task EveryDocumentBecomesOneLayerOfItsPackAndKeepsItsFormerFields()
    {
        await FormerCompendium.InsertAsync(_database, Token);
        var before = await ReadAsync(Entries);

        await MigrateAsync();

        var after = await ReadAsync(Entries);
        Assert.Equal(before.Count, after.Count);
        foreach (var (id, document) in after)
        {
            var layer = Assert.Single(document["layers"].AsBsonArray).AsBsonDocument;
            Assert.Equal(document["packId"], layer["packId"]);
            Assert.Equal(new BsonDateTime(Imported.ToDateTimeUtc()), layer["firstImportedAt"]);
            document.Remove("layers");
            document.Remove("searchViews");
            Assert.Equal(before[id], document);
        }

        Assert.All((await ReadAsync(Packs)).Values, pack => Assert.Equal(pack["importedAt"], pack["firstImportedAt"]));
        Assert.Empty(_log.Entries);
    }

    [Fact]
    public async Task ASecondRunChangesNothing()
    {
        await FormerCompendium.InsertAsync(_database, Token);
        await MigrateAsync();
        var (entries, packs) = (await ReadAsync(Entries), await ReadAsync(Packs));

        await MigrateAsync();

        Assert.Equal(entries, await ReadAsync(Entries));
        Assert.Equal(packs, await ReadAsync(Packs));
    }

    [Fact]
    public async Task AnInterruptedRunIsCompletedByTheNextOne()
    {
        await FormerCompendium.InsertAsync(_database, Token);
        await MigrateAsync();
        var complete = await ReadAsync(Entries);
        await Entries.UpdateManyAsync(
            Builders<BsonDocument>.Filter.In("_id", [Toad, Veil]),
            Builders<BsonDocument>.Update.Unset("layers").Unset("searchViews"),
            cancellationToken: Token);

        await MigrateAsync();

        Assert.Equal(complete, await ReadAsync(Entries));
    }

    [Fact]
    public async Task AnEntryWithoutItsPackCountsAsImportedAtTheEpoch()
    {
        await FormerCompendium.InsertAsync(_database, Token);
        await Packs.DeleteManyAsync(Builders<BsonDocument>.Filter.Empty, Token);

        await MigrateAsync();

        Assert.All(
            (await ReadAsync(Entries)).Values,
            document => Assert.Equal(new BsonDateTime(0), document["layers"][0]["firstImportedAt"]));
    }

    [Theory]
    [InlineData("name")]
    [InlineData("rules")]
    [InlineData("image")]
    [InlineData("sources")]
    [InlineData("views")]
    [InlineData("sort")]
    [InlineData("removed")]
    [InlineData("hash")]
    public async Task ADifferenceInOneEntryWritesNothingAndNamesIt(string changed)
    {
        await FormerCompendium.InsertAsync(_database, Token);
        var (entries, packs) = (await ReadAsync(Entries), await ReadAsync(Packs));

        var migration = new CompendiumLayerMigration(_log, (former, firstImportedAt) =>
        {
            var converted = CompendiumLayerMigration.Convert(former, firstImportedAt);
            return former.Id == Toad ? Break(converted, changed) : converted;
        });

        await Assert.ThrowsAsync<InvalidOperationException>(() => migration.MigrateAsync(_database, Token));

        Assert.Equal(entries, await ReadAsync(Entries));
        Assert.Equal(packs, await ReadAsync(Packs));
        var (level, message) = Assert.Single(_log.Entries);
        Assert.Equal(LogLevel.Error, level);
        Assert.EndsWith($": {Toad}", message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ADocumentThatCannotBeReadStopsTheStartOfTheHost()
    {
        await FormerCompendium.InsertAsync(_database, Token);
        await Entries.UpdateManyAsync(
            Builders<BsonDocument>.Filter.In("_id", [Toad, Veil]),
            Builders<BsonDocument>.Update.Set("name", new BsonDocument()),
            cancellationToken: Token);
        var entries = await ReadAsync(Entries);
        var builder = Host.CreateApplicationBuilder();
        builder.Services.AddSingleton(_database);
        builder.Services.AddSingleton<ILogger<CompendiumLayerMigration>>(_log);
        builder.Services.AddSingleton<ICollectionMigration, CompendiumLayerMigration>();
        builder.Services.AddHostedService<MongoMigrationRunner>();
        using var host = builder.Build();

        await Assert.ThrowsAsync<InvalidOperationException>(() => host.StartAsync(Token));

        Assert.Equal(entries, await ReadAsync(Entries));
        Assert.Contains(_log.Entries, entry =>
            entry.Message.Contains(Toad, StringComparison.Ordinal) && entry.Message.Contains(Veil, StringComparison.Ordinal));
    }

    private static CompendiumEntryDocument Break(CompendiumEntryDocument document, string changed)
    {
        var layer = document.Layers![0];
        var view = document.SearchViews![0];
        return changed switch
        {
            "name" => document with { Layers = [layer with { Name = new() { ["en"] = "Other" } }] },
            "rules" => document with { Layers = [layer with { Rolls = null }] },
            "image" => document with { Layers = [layer with { Image = null }] },
            "sources" => document with { Layers = [layer with { Sources = [layer.Sources[0] with { Kind = SourceKind.Srd }] }] },
            "views" => document with { SearchViews = [view with { FacetValues = [] }] },
            "sort" => document with { SearchViews = [view with { SortNames = new() { ["en"] = view.SortNames["en"] } }] },
            "removed" => document with { Layers = [layer with { RemovedAt = Imported }] },
            "hash" => document with { Layers = [layer with { ContentHash = "other" }] },
            _ => throw new ArgumentOutOfRangeException(nameof(changed)),
        };
    }

    private static async Task<Dictionary<string, BsonDocument>> ReadAsync(IMongoCollection<BsonDocument> collection) =>
        (await collection.Find(Builders<BsonDocument>.Filter.Empty).ToListAsync(Token))
        .ToDictionary(document => document["_id"].AsString, StringComparer.Ordinal);

    private Task MigrateAsync() => new CompendiumLayerMigration(_log).MigrateAsync(_database, Token);

    private sealed class RecordingLogger : ILogger<CompendiumLayerMigration>
    {
        public List<(LogLevel Level, string Message)> Entries { get; } = [];

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Entries.Add((logLevel, formatter(state, exception)));
    }
}
