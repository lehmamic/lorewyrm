using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.Compendium.Migration;
using DmTool.IntegrationTests.Persistence;
using Microsoft.Extensions.Logging;
using MongoDB.Bson;
using MongoDB.Driver;
using static DmTool.Testing.BookSectionFactory;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Compendium.Layers;

public sealed class BookSectionLayerMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private const string Casting = "dnd-2024:sample-book:magic:casting";
    private const string Rules = "dnd-2024:sample-srd:basics:rules";

    private static readonly SourceAccess WithBook = new(new HashSet<BookId> { BookId.From("dnd-2024:sample-book") });

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly RecordingLogger _log = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private IMongoCollection<BsonDocument> Sections =>
        _database.GetCollection<BsonDocument>(BookSectionDocument.CollectionName);

    [Fact]
    public async Task EveryDocumentBecomesOneLayerOfItsPackAndKeepsItsFormerFields()
    {
        await InsertFormerAsync();
        var before = await ReadAsync();
        var outline = await OutlineAsync();

        await MigrateAsync();

        var after = await ReadAsync();
        Assert.Equal(before.Count, after.Count);
        foreach (var (id, document) in after)
        {
            var layer = Assert.Single(document["layers"].AsBsonArray).AsBsonDocument;
            Assert.All(layer.Elements, element => Assert.Equal(document[element.Name], element.Value));
            document.Remove("layers");
            Assert.Equal(before[id], document);
        }

        Assert.Equal(outline, await OutlineAsync());
        Assert.Empty(_log.Entries);
    }

    [Fact]
    public async Task ASecondRunChangesNothingAndAnInterruptedRunIsCompleted()
    {
        await InsertFormerAsync();
        await MigrateAsync();
        var complete = await ReadAsync();

        await MigrateAsync();
        Assert.Equal(complete, await ReadAsync());

        await Sections.UpdateOneAsync(
            Builders<BsonDocument>.Filter.Eq("_id", Casting),
            Builders<BsonDocument>.Update.Unset("layers"),
            cancellationToken: Token);
        await MigrateAsync();
        Assert.Equal(complete, await ReadAsync());
    }

    [Theory]
    [InlineData("pack")]
    [InlineData("title")]
    [InlineData("text")]
    [InlineData("page")]
    [InlineData("images")]
    [InlineData("search")]
    [InlineData("hash")]
    public async Task ADifferenceInOneSectionWritesNothingAndNamesIt(string changed)
    {
        await InsertFormerAsync();
        var before = await ReadAsync();
        var migration = new BookSectionLayerMigration(_log, former =>
        {
            var converted = BookSectionLayerMigration.Convert(former);
            return former.Id == Casting ? converted with { Layers = [Break(converted.Layers![0], changed)] } : converted;
        });

        await Assert.ThrowsAsync<InvalidOperationException>(() => migration.MigrateAsync(_database, Token));

        Assert.Equal(before, await ReadAsync());
        var (level, message) = Assert.Single(_log.Entries);
        Assert.Equal(LogLevel.Error, level);
        Assert.EndsWith($": {Casting}", message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ADocumentThatCannotBeReadStopsTheRun()
    {
        await InsertFormerAsync();
        await Sections.UpdateOneAsync(
            Builders<BsonDocument>.Filter.Eq("_id", Casting),
            Builders<BsonDocument>.Update.Set("title", new BsonDocument()),
            cancellationToken: Token);
        var before = await ReadAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(MigrateAsync);

        Assert.Equal(before, await ReadAsync());
        Assert.Contains(_log.Entries, entry => entry.Message.EndsWith($": {Casting}", StringComparison.Ordinal));
    }

    private static BookSectionLayerDocument Break(BookSectionLayerDocument layer, string changed) => changed switch
    {
        "pack" => layer with { PackId = "other-pack" },
        "title" => layer with { Title = new() { ["en"] = "Other" } },
        "text" => layer with { Text = new() { ["en"] = "Other" } },
        "page" => layer with { Page = null },
        "images" => layer with { Images = [] },
        "search" => layer with { SearchTexts = [] },
        "hash" => layer with { ContentHash = "other" },
        _ => throw new ArgumentOutOfRangeException(nameof(changed)),
    };

    private async Task InsertFormerAsync()
    {
        await new MongoBookContentRepository(_database).SaveAsync(
            [
                Section(Casting, images: [new BookSectionImage("map.png", ImageId.New())]),
                Section(Rules, SourceKind.Srd, text: Text("Open rules."), untranslated: ["de"]),
            ],
            Token);
        await Sections.UpdateManyAsync(
            Builders<BsonDocument>.Filter.Empty, Builders<BsonDocument>.Update.Unset("layers"), cancellationToken: Token);
    }

    private async Task<string[]> OutlineAsync() =>
    [
        .. (await new MongoBookContentRepository(_database).ListOutlineAsync(RuleSystemId.From("dnd-2024"), WithBook, Token))
            .Select(section => $"{section.Id} {section.Position} {section.Title.Texts["en"]}"),
    ];

    private async Task<Dictionary<string, BsonDocument>> ReadAsync() =>
        (await Sections.Find(Builders<BsonDocument>.Filter.Empty).ToListAsync(Token))
        .ToDictionary(document => document["_id"].AsString, StringComparer.Ordinal);

    private Task MigrateAsync() => new BookSectionLayerMigration(_log).MigrateAsync(_database, Token);

    private sealed class RecordingLogger : ILogger<BookSectionLayerMigration>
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
