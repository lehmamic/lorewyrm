using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.Compendium.Migration;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using MongoDB.Driver.Core.Configuration;
using MongoDB.Driver.Core.Events;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class EntrySortValueTests : IClassFixture<MongoFixture>
{
    private const string ByLevel = """{"entries":[],"entryViews":{"spell":{"sort":["level"]}}}""";
    private const string ByCost = """{"entries":[],"entryViews":{"spell":{"sort":["cost.amount","level"]}}}""";

    private static readonly RuleSystemId Dnd = RuleSystemCatalog.DnD2024;
    private static readonly SourceAccess WithBook = new(new HashSet<BookId> { BookId.Of(Dnd, Book) });

    private readonly CollectionTraffic _traffic = new(CompendiumEntryDocument.CollectionName);
    private readonly IMongoDatabase _database;
    private readonly MongoCompendiumRepository _repository;
    private readonly MongoRulePluginRepository _plugins;
    private Action? _beforeUpdate;
    private int _updates;

    public EntrySortValueTests(MongoFixture mongo)
    {
        _database = mongo.NewDatabase(Observe);
        _repository = CompendiumRepositories.Mongo(_database);
        _plugins = new MongoRulePluginRepository(_database, new RulePluginCache());
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private IMongoCollection<BsonDocument> Stored => _database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName);

    [Fact]
    public async Task EveryInstalledVersionSortsWithoutReadingTheRuleData()
    {
        await _plugins.AddAsync(Plugin("1.0.0", ByLevel), Token);
        await _plugins.AddAsync(Plugin("2.0.0", ByCost), Token);

        await _repository.SaveAsync(Entries(textLength: 1), Token);
        var expected = await AnswersAsync();
        var small = await MeasureAsync();
        await _repository.SaveAsync(Entries(textLength: 20_000), Token);

        Assert.Equal(expected, await AnswersAsync());
        Assert.Equal(
            ["level open: d c b a", "level book: a d c b", "cost open: b a d c", "cost book: b a d c"], expected);
        var large = await MeasureAsync();
        Assert.True(small > 0);
        Assert.True(
            small == large,
            $"The searches read {small:N0} bytes, and {large:N0} with longer rule data. Sort and filter only by fields of searchViews.");
    }

    [Fact]
    public async Task OldEntriesAreSortedTheSameBeforeAndAfterTheMigration()
    {
        await _repository.SaveAsync(Entries(textLength: 1), Token);
        await _repository.SaveAsync([Entry("dnd-2024:item:rope", data: """{"level":1}"""), Entry("dnd-2024:spell:gone", removedAt: WorldFactory.CreatedAt)], Token);
        await _plugins.AddAsync(Plugin("1.0.0", ByLevel), Token);
        await _plugins.AddAsync(Plugin("2.0.0", ByCost), Token);
        var before = await AnswersAsync();
        Assert.Empty(await PathsAsync());

        await MigrateAsync();

        Assert.Equal(before, await AnswersAsync());
        Assert.Equal(["cost.amount level"], await PathsAsync());
        var written = _updates;
        await MigrateAsync();
        Assert.Equal(written, _updates);
    }

    [Fact]
    public async Task TheValuesFollowTheInstalledPlugins()
    {
        await _repository.SaveAsync(Entries(textLength: 1), Token);
        var first = Plugin("1.0.0", ByLevel);
        await _plugins.AddAsync(first, Token);
        await _repository.RefreshSortValuesAsync(Dnd, Token);
        Assert.Equal(["level"], await PathsAsync());

        await _plugins.ReplaceAsync(Plugin("1.0.0", ByCost), Token);
        var before = await AnswersAsync();
        await _repository.RefreshSortValuesAsync(Dnd, Token);
        Assert.Equal(["cost.amount level"], await PathsAsync());
        Assert.Equal(before, await AnswersAsync());

        await _plugins.RemoveAsync(RemovedRulePlugin.CleanedUp(first, [], WorldFactory.CreatedAt), Token);
        await _repository.RefreshSortValuesAsync(Dnd, Token);
        Assert.Empty(await PathsAsync());
    }

    [Fact]
    public async Task ARefreshDoesNotOverwriteTheValuesOfAnEntrySavedMeanwhile()
    {
        var id = "dnd-2024:spell:a";
        await _repository.SaveAsync([Entry(id, data: """{"level":1}""", hash: "one")], Token);
        await _plugins.AddAsync(Plugin("1.0.0", ByLevel), Token);
        _beforeUpdate = () => Task.Run(() => _repository.SaveAsync([Entry(id, data: """{"level":2}""", hash: "two")], Token)).Wait(Token);

        await _repository.RefreshSortValuesAsync(Dnd, Token);

        var view = (await Stored.Find(new BsonDocument("_id", id)).SingleAsync(Token))["searchViews"][0];
        Assert.Equal(2, view["sortValues"][0]["value"].AsDouble);
    }

    // The book has no cost in a, so that it comes from the SRD, and omits it on purpose in c.
    private static CompendiumEntry[] Entries(int textLength)
    {
        var text = new string('x', textLength);
        EntryLayer Srd(int level, int cost) =>
            SrdLayer(name: Text("Spark"), data: $$"""{"level":{{level}},"cost":{"amount":{{cost}}},"text":"{{text}}"}""", facets: [new EntryFacet("school", "fire")]);
        EntryLayer InBook(int level) =>
            Layer(name: Text("Spark"), data: $$"""{"level":{{level}},"note":"{{text}}"}""", facets: [new EntryFacet("school", "fire")]);

        return
        [
            Layered("dnd-2024:spell:a", Srd(level: 9, cost: 2), InBook(level: 0)),
            Layered("dnd-2024:spell:b", Srd(level: 5, cost: 1)),
            Layered("dnd-2024:spell:c", SrdLayer(name: Text("Spark"), data: $$"""{"level":3,"text":"{{text}}"}""", facets: [new EntryFacet("school", "fire")])),
            Layered("dnd-2024:spell:d", Srd(level: 1, cost: 4)),
        ];
    }

    private async Task<string[]> AnswersAsync()
    {
        var answers = new List<string>();
        foreach (var (order, pack) in new[] { ("level", ByLevel), ("cost", ByCost) })
        {
            foreach (var (books, access) in new[] { ("open", SourceAccess.OnlyOpen), ("book", WithBook) })
            {
                var page = await _repository.SearchAsync(Search(pack, access, take: 10), Token);
                Assert.Equal(4, page.TotalCount);
                answers.Add($"{order} {books}: {string.Join(' ', page.Entries.Select(entry => entry.Id.Slug))}");
            }
        }

        return [.. answers];
    }

    // Without a page, because its entries are read completely.
    private Task<long> MeasureAsync() =>
        _traffic.MeasureAsync(async () =>
        {
            foreach (var pack in new[] { ByLevel, ByCost })
            {
                var search = Search(pack, WithBook, take: 0);
                await _repository.SearchAsync(search, Token);
                await _repository.SearchAsync(search with { Text = "spark" }, Token);
                await _repository.SearchAsync(search with { Facets = [new FacetFilter("school", ["fire"])] }, Token);
            }
        });

    private static CompendiumSearch Search(string pack, SourceAccess access, int take) =>
        new(Dnd, access, ["spell"], Text: null, 0, take, Order: EntryListOrder.Parse(pack));

    private async Task<string[]> PathsAsync() =>
    [
        .. (await Stored.Find(new BsonDocument("searchViews.sortValues", new BsonDocument("$exists", true))).ToListAsync(Token))
            .SelectMany(entry => entry["searchViews"].AsBsonArray)
            .Select(view => string.Join(' ', view["sortValues"].AsBsonArray.Select(value => value["path"].AsString)))
            .Distinct(),
    ];

    private Task MigrateAsync() => new EntrySortValueMigration(new RulePluginCache()).MigrateAsync(_database, Token);

    private static RulePlugin Plugin(string version, string pack) =>
        RulePlugin.Install(
            PluginManifest.Create(
                Dnd,
                PluginVersion.From(version),
                ApiVersion.From("1.40"),
                new Dictionary<string, string> { ["en"] = "D&D", ["de"] = "D&D" },
                ["en", "de"],
                "proprietary"),
            $$"""{"id":"dnd-2024","version":"{{version}}"}""",
            "definePlugin({});",
            pack,
            WorldFactory.CreatedAt);

    private void Observe(ClusterBuilder cluster)
    {
        _traffic.Subscribe(cluster);
        cluster.Subscribe<CommandStartedEvent>(started =>
        {
            if (started.CommandName == "update")
            {
                Interlocked.Increment(ref _updates);
                Interlocked.Exchange(ref _beforeUpdate, null)?.Invoke();
            }
        });
    }
}
