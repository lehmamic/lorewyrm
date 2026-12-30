using System.Collections.Concurrent;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.Infrastructure.Persistence.RulesContent;
using DmTool.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using MongoDB.Driver;
using MongoDB.Driver.Core.Configuration;
using MongoDB.Driver.Core.Events;
using NodaTime;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class RulesContentCacheTests : IClassFixture<MongoFixture>
{
    private const string OtherBook = "other-book";

    private static readonly RuleSystemId Dnd = RuleSystemCatalog.DnD2024;
    private static readonly BookId First = BookId.Of(Dnd, Book);
    private static readonly BookId Second = BookId.Of(Dnd, OtherBook);
    private static readonly SourceAccess WithBook = new(new HashSet<BookId> { First });
    private static readonly CompendiumEntryId Dart = CompendiumEntryId.From("dnd-2024:spell:ember-dart");
    private static readonly CompendiumEntryId Veil = CompendiumEntryId.From("dnd-2024:spell:frost-veil");
    private static readonly CompendiumEntryId Unknown = CompendiumEntryId.From("dnd-2024:spell:unknown");
    private static readonly EntryFacet Fire = new("element", "fire");
    private static readonly EntryFacet Ice = new("element", "ice");

    private readonly ConcurrentQueue<string> _commands = new();
    private readonly MutableClock _clock = new(WorldFactory.CreatedAt);
    private readonly IMongoDatabase _database;
    private readonly Server _server;

    public RulesContentCacheTests(MongoFixture mongo)
    {
        _database = mongo.NewDatabase(Observe);
        _server = new Server(_database, _clock);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ASecondReadAsksTheDatabaseNothing()
    {
        await _server.Compendium.SaveAsync([Entry(facets: [Fire]), Entry(Veil.Value, name: Text("Frost Veil"))], Token);
        await _server.Packs.SaveAsync(ContentPackFactory.Pack("1.0.0"), Token);
        await _server.Plugins.AddAsync(Plugin("1.0.0"), Token);
        var first = await ReadAllAsync(_server);
        _commands.Clear();

        var second = await ReadAllAsync(_server);

        Assert.Empty(_commands);
        Assert.Equal(first, second);
        Assert.Equal(["Ember Dart", "Frost Veil"], second.Take(2));
    }

    [Fact]
    public async Task OnlyTheEntriesThatAreNotKnownAreRead()
    {
        await _server.Compendium.SaveAsync([Entry(), Entry(Veil.Value)], Token);
        await _server.Compendium.FindByIdsAsync([Dart], Token);
        await _server.Compendium.FindByIdsAsync([Dart, Veil, Dart], Token);
        _commands.Clear();

        var found = await _server.Compendium.FindByIdsAsync([Veil, Dart], Token);

        Assert.Empty(_commands);
        Assert.Equal([Dart, Veil], found.Select(entry => entry.Id).OrderBy(id => id.Value, StringComparer.Ordinal));
    }

    [Fact]
    public async Task ManyReadsAfterTheIntervalAskOnceForTheVersion()
    {
        await _server.Compendium.SaveAsync([Entry()], Token);
        await _server.Compendium.FindByIdsAsync([Dart], Token);
        _clock.Advance(RulesContentCache.CheckInterval);
        _commands.Clear();

        await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => _server.Compendium.FindByIdsAsync([Dart], Token)));

        Assert.Single(_commands);
    }

    [Fact]
    public async Task ManyCallersShareOneLoad()
    {
        await _server.Compendium.SaveAsync([Entry()], Token);
        _commands.Clear();

        await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => _server.Compendium.FindByIdsAsync([Dart, Veil], Token)));

        Assert.Single(_commands);
    }

    [Fact]
    public async Task AWriteOfEntriesIsVisibleAtOnce()
    {
        Assert.Empty(await _server.Compendium.FindByIdsAsync([Dart], Token));
        await _server.Compendium.SaveAsync([Entry()], Token);
        Assert.Equal("Ember Dart", await NameAsync(_server));

        await _server.Compendium.SaveAsync([Entry(name: Text("Renamed"), hash: "changed")], Token);
        Assert.Equal("Renamed", await NameAsync(_server));
        Assert.Equal("Renamed", Assert.Single(await _server.Compendium.ListNamesAsync(Dnd, WithBook, Token)).Name.Texts["en"]);

        await _server.Compendium.DeleteAsync(Dart, Token);
        Assert.Empty(await _server.Compendium.FindByIdsAsync([Dart], Token));

        await _server.Compendium.RestoreMissingLayersAsync(Dart, Entry().Layers, Token);
        Assert.Equal("Ember Dart", await NameAsync(_server));
    }

    [Fact]
    public async Task AWriteOfPacksClaimsAndPluginsIsVisibleAtOnce()
    {
        var pack = ContentPackFactory.Pack("1.0.0");
        Assert.Null(await _server.Packs.FindByIdAsync(pack.Id, Token));
        await _server.Packs.SaveAsync(pack, Token);
        Assert.Equal("1.0.0", (await _server.Packs.FindByIdAsync(pack.Id, Token))!.Version);
        await _server.Packs.DeleteAsync(pack.Id, Token);
        Assert.Empty(await _server.Packs.ListAsync(Token));

        var choice = new EntryReplacement(Dart, Veil);
        Assert.Empty((await _server.Compendium.ListReplacementsAsync(Dnd, [], Token)).Claims);
        await _server.Replacements.ChooseAsync(choice, Token);
        Assert.True(Assert.Single((await _server.Compendium.ListReplacementsAsync(Dnd, [], Token)).Claims).IsChosen);
        await _server.Replacements.ForgetChoicesAsync([choice], Token);
        Assert.Empty((await _server.Compendium.ListReplacementsAsync(Dnd, [], Token)).Claims);
        await _server.Replacements.KeepClaimsAsync([new ReplacementClaim(Veil, Dart, IsActive: false)], Token);
        Assert.Single((await _server.Compendium.ListReplacementsAsync(Dnd, [], Token)).Claims);

        var plugin = Plugin("1.0.0");
        Assert.Empty(await _server.Plugins.ListInstalledAsync(Token));
        await _server.Plugins.AddAsync(plugin, Token);
        Assert.Equal(plugin.Id, Assert.Single(await _server.Plugins.ListBySystemAsync(Dnd, Token)).Id);
        await _server.Plugins.ReplaceAsync(Plugin("1.0.0", script: "definePlugin({ a: 1 });"), Token);
        Assert.Equal("definePlugin({ a: 1 });", (await _server.Plugins.FindByIdAsync(plugin.Id, Token))!.Script);
        await _server.Plugins.RemoveAsync(
            RemovedRulePlugin.CleanedUp(plugin, [new ReplacementClaim(Veil, Dart, IsActive: false)], WorldFactory.CreatedAt), Token);
        Assert.Null(await _server.Plugins.FindByIdAsync(plugin.Id, Token));
        Assert.NotNull(await _server.Plugins.FindRemovedAsync(plugin.Id, Token));
        Assert.Single(await _server.Plugins.ListRemovedWithClaimsAsync(Dnd, Token));
        await _server.Plugins.RestoreAsync(plugin, Token);
        Assert.Null(await _server.Plugins.FindRemovedAsync(plugin.Id, Token));
        Assert.Single(await _server.Plugins.ListAsync(Token));
    }

    [Fact]
    public async Task AnotherServerSeesAWriteAfterTheInterval()
    {
        var other = new Server(_database, _clock);
        await _server.Compendium.SaveAsync([Entry()], Token);
        Assert.Equal("Ember Dart", await NameAsync(other));

        await _server.Compendium.SaveAsync([Entry(name: Text("Renamed"), hash: "changed")], Token);
        _clock.Advance(RulesContentCache.CheckInterval);

        Assert.Equal("Renamed", await NameAsync(other));
    }

    [Fact]
    public async Task AWriteWithoutANewVersionIsSeenWhenTheContentExpires()
    {
        await _server.Compendium.SaveAsync([Entry()], Token);
        Assert.Equal("Ember Dart", await NameAsync(_server));
        await new MongoCompendiumRepository(_database, new CompendiumEntryCache()).SaveAsync([Entry(name: Text("Renamed"), hash: "changed")], Token);

        _clock.Advance(RulesContentCache.MaxAge);

        Assert.Equal("Renamed", await NameAsync(_server));
    }

    [Fact]
    public async Task ALoadThatOverlapsAWriteIsNotKept()
    {
        var started = new TaskCompletionSource();
        var finish = new TaskCompletionSource<string>();
        var overlapping = _server.Cache.GetAsync(
            "key",
            _ =>
            {
                started.SetResult();
                return finish.Task;
            },
            Token);
        await started.Task;

        await _server.Cache.ChangeAsync(() => Task.CompletedTask);
        finish.SetResult("former");

        Assert.Equal("former", await overlapping);
        Assert.Equal("current", await _server.Cache.GetAsync("key", _ => Task.FromResult("current"), Token));
    }

    [Fact]
    public async Task AFailedWriteStillMarksAChange()
    {
        var other = new Server(_database, _clock);
        await _server.Compendium.SaveAsync([Entry()], Token);
        Assert.Equal("Ember Dart", await NameAsync(_server));
        Assert.Equal("Ember Dart", await NameAsync(other));

        await Assert.ThrowsAsync<InvalidOperationException>(() => _server.Cache.ChangeAsync(async () =>
        {
            await new MongoCompendiumRepository(_database, new CompendiumEntryCache()).SaveAsync([Entry(name: Text("Half written"), hash: "changed")], Token);
            throw new InvalidOperationException();
        }));

        Assert.Equal("Half written", await NameAsync(_server));
        _clock.Advance(RulesContentCache.CheckInterval);
        Assert.Equal("Half written", await NameAsync(other));
    }

    [Fact]
    public async Task ACancelledWriteStillMarksAChange()
    {
        await _server.Compendium.SaveAsync([Entry()], Token);
        var before = await VersionAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            _server.Compendium.SaveAsync([Entry(name: Text("Renamed"), hash: "changed")], new CancellationToken(canceled: true)));

        Assert.NotEqual(before, await VersionAsync());
    }

    [Fact]
    public async Task BooksInAnotherOrderNeverShareAnAnswer()
    {
        await _server.Compendium.SaveAsync(
            [
                Layered(
                    Dart.Value,
                    SrdLayer(name: Text("Open"), facets: []),
                    Layer(name: Text("First"), facets: [Fire]),
                    Layer("other-pack", [new EntrySource(OtherBook, SourceKind.Book, 1)], name: Text("Second"), facets: [Ice])),
            ],
            Token);
        SourceAccess firstWins = new([new HashSet<BookId> { First }, new HashSet<BookId> { Second }]);
        SourceAccess secondWins = new([new HashSet<BookId> { Second }, new HashSet<BookId> { First }]);

        // Twice, so that the second round is answered from memory
        for (var round = 0; round < 2; round++)
        {
            Assert.Equal(("First", 1, 0, 1, 0), await AnswersAsync(firstWins));
            Assert.Equal(("Second", 0, 1, 0, 1), await AnswersAsync(secondWins));
            Assert.Equal(("Open", 0, 0, 0, 0), await AnswersAsync(SourceAccess.OnlyOpen));
        }

        Assert.Equal([Dart], await _server.Compendium.ListIdsInSeveralBooksAsync(Dnd, firstWins, Token));
        Assert.Empty(await _server.Compendium.ListIdsInSeveralBooksAsync(Dnd, WithBook, Token));
        Assert.Empty(await _server.Compendium.ListIdsInSeveralBooksAsync(Dnd, SourceAccess.OnlyOpen, Token));
    }

    [Fact]
    public async Task TheSameBooksOfOneTierShareAnAnswer()
    {
        await _server.Compendium.SaveAsync([Entry()], Token);
        await _server.Compendium.ListNamesAsync(Dnd, new SourceAccess(new HashSet<BookId> { First, Second }), Token);
        _commands.Clear();

        await _server.Compendium.ListNamesAsync(Dnd, new SourceAccess(new HashSet<BookId> { Second, First }), Token);

        Assert.Empty(_commands);
    }

    [Fact]
    public async Task EveryPartOfASearchChangesTheAnswer()
    {
        await _server.Compendium.SaveAsync(
            [
                Entry(name: Text("Alpha", "Zeta"), tags: ["a"], facets: [Fire]),
                Entry(Veil.Value, name: Text("Beta", "Eta"), tags: ["b"], facets: [Ice]),
                Entry("dnd-2024:item:rope", name: Text("Gamma", "Theta"), tags: ["a", "b"]),
            ],
            Token);
        var all = new CompendiumSearch(Dnd, WithBook, [], Text: null, 0, 10);
        var byData = EntryListOrder.Parse("""{"entryViews":{"spell":{"sort":["level"]},"item":{"sort":["level"]}}}""");
        CompendiumSearch[] searches =
        [
            all,
            all with { Locale = "de" },
            all with { Types = ["spell"] },
            all with { Types = ["spell", "item"], Order = byData },
            all with { Types = ["item", "spell"], Order = byData },
            all with { Tags = ["a"] },
            all with { AnyTags = ["a"] },
            all with { Tags = ["a", "b"] },
            all with { AnyTags = ["a", "b"] },
            all with { Facets = [new FacetFilter(Fire.Key, [Fire.Value])] },
            all with { Facets = [new FacetFilter(Fire.Key, [Ice.Value])] },
            all with { OnlyRollTables = true },
            all with { Text = "alpha" },
            all with { Text = "beta" },
            all with { Skip = 1, Take = 1 },
            all with { Skip = 2, Take = 1 },
            all with { Access = SourceAccess.OnlyOpen },
        ];
        var stored = new MongoCompendiumRepository(_database, new CompendiumEntryCache());

        foreach (var search in searches.Concat(searches))
        {
            var expected = await stored.SearchAsync(search, Token);
            var actual = await _server.Compendium.SearchAsync(search, Token);
            Assert.Equal(expected.TotalCount, actual.TotalCount);
            Assert.Equal(expected.Entries.Select(entry => entry.Id), actual.Entries.Select(entry => entry.Id));
        }
    }

    [Fact]
    public async Task ACancelledCallerDoesNotBreakTheOthers()
    {
        var started = new TaskCompletionSource();
        var finish = new TaskCompletionSource<string>();
        using var cancellation = CancellationTokenSource.CreateLinkedTokenSource(Token);
        var cancelled = _server.Cache.GetAsync(
            "key",
            async token =>
            {
                started.SetResult();
                return await finish.Task.WaitAsync(token);
            },
            cancellation.Token);
        await started.Task;
        var waiting = _server.Cache.GetAsync("key", _ => Task.FromResult("not shared"), Token);

        await cancellation.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => cancelled);
        finish.SetResult("shared");

        Assert.Equal("shared", await waiting);
    }

    [Fact]
    public async Task AFailedLoadIsNotKept()
    {
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _server.Cache.GetAsync<string>("key", _ => throw new InvalidOperationException(), Token));
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _server.Cache.FindEntriesAsync([Dart], (_, _) => throw new InvalidOperationException(), Token));

        Assert.Equal("loaded", await _server.Cache.GetAsync("key", _ => Task.FromResult("loaded"), Token));
        Assert.Single(await _server.Cache.FindEntriesAsync([Dart], (_, _) => Task.FromResult<IReadOnlyList<CompendiumEntry>>([Entry()]), Token));
    }

    [Fact]
    public async Task MoreEntriesThanFitAreAllAnswered()
    {
        CompendiumEntry[] entries = [.. Enumerable.Range(0, 1600).Select(number => Entry($"dnd-2024:spell:number-{number}"))];
        await _server.Compendium.SaveAsync(entries, Token);

        var found = await _server.Compendium.FindByIdsAsync([.. entries.Select(entry => entry.Id)], Token);

        Assert.Equal(entries.Length, found.Count);
    }

    [Fact]
    public async Task TheLeastRecentlyUsedValueIsForgottenFirst()
    {
        var values = new RecentTasks<string, int>(2);
        foreach (var key in (string[])["a", "b", "a", "c"])
        {
            await values.GetOrAdd(key, () => Task.FromResult(1));
        }

        Assert.Equal(1, await values.GetOrAdd("a", () => Task.FromResult(2)));
        Assert.Equal(2, await values.GetOrAdd("b", () => Task.FromResult(2)));
    }

    private static async Task<string> NameAsync(Server server) =>
        Assert.Single(await server.Compendium.FindByIdsAsync([Dart], Token)).MainLayer.Name.Texts["en"];

    private static async Task<IReadOnlyList<string>> ReadAllAsync(Server server)
    {
        var search = new CompendiumSearch(Dnd, WithBook, ["spell"], Text: null, 0, 1);
        var counts = await server.Compendium.CountAsync(Dnd, WithBook, "spell", Token);
        var names = await server.Compendium.ListNamesAsync(Dnd, WithBook, Token);
        return
        [
            .. (await server.Compendium.SearchAsync(search, Token)).Entries.Select(entry => entry.MainLayer.Name.Texts["en"]),
            .. (await server.Compendium.SearchAsync(search with { Skip = 1 }, Token)).Entries.Select(entry => entry.MainLayer.Name.Texts["en"]),
            .. (await server.Compendium.FindByIdsAsync([Dart, Unknown], Token)).Select(entry => entry.Id.Value),
            .. names.Select(name => name.Id.Value).Order(StringComparer.Ordinal),
            $"{counts.Types["spell"].All} {counts.Facets[Fire]}",
            .. (await server.Compendium.ListRelatedAsync(Dnd, WithBook, "spell", [Fire], Token)).Select(entry => entry.Id.Value),
            .. (await server.Compendium.ListIdsInSeveralBooksAsync(Dnd, WithBook, Token)).Select(id => id.Value),
            $"{(await server.Compendium.ListReplacementsAsync(Dnd, [Dart], Token)).Active.Count}",
            .. (await server.Packs.ListAsync(Token)).Select(pack => pack.Id.Value),
            (await server.Packs.FindByIdAsync(ContentPackId.From(ContentPackFactory.Sample), Token))!.Version,
            .. (await server.Packs.CountEntriesBySourceAsync(Token)).Select(count => $"{count.Key} {count.Value}"),
            .. (await server.Plugins.ListAsync(Token)).Select(plugin => plugin.Id.Value),
            .. (await server.Plugins.ListBySystemAsync(Dnd, Token)).Select(plugin => plugin.Id.Value),
            .. (await server.Plugins.ListInstalledAsync(Token)).Select(plugin => plugin.Version.Value),
            (await server.Plugins.FindByIdAsync(RulePluginId.From("dnd-2024@1.0.0"), Token))!.Id.Value,
            $"{await server.Plugins.FindRemovedAsync(RulePluginId.From("dnd-2024@0.9.0"), Token) is null}",
            $"{(await server.Plugins.ListRemovedWithClaimsAsync(Dnd, Token)).Count}",
        ];
    }

    private async Task<(string Name, int Fire, int Ice, int RelatedToFire, int FoundByIce)> AnswersAsync(SourceAccess access)
    {
        var counts = await _server.Compendium.CountAsync(Dnd, access, "spell", Token);
        var foundByIce = await _server.Compendium.SearchAsync(
            new CompendiumSearch(Dnd, access, [], Text: null, 0, 10, [new FacetFilter(Ice.Key, [Ice.Value])]), Token);
        return (
            Assert.Single(await _server.Compendium.ListNamesAsync(Dnd, access, Token)).Name.Texts["en"],
            counts.Facets.GetValueOrDefault(Fire),
            counts.Facets.GetValueOrDefault(Ice),
            (await _server.Compendium.ListRelatedAsync(Dnd, access, "spell", [Fire], Token)).Count,
            foundByIce.TotalCount);
    }

    private async Task<string> VersionAsync() =>
        (await _database.GetCollection<RulesContentVersionDocument>(RulesContentVersionDocument.CollectionName)
            .Find(_ => true).SingleAsync(Token)).Version;

    private void Observe(ClusterBuilder cluster) =>
        cluster.Subscribe<CommandStartedEvent>(started =>
        {
            if (started.CommandName is "find" or "aggregate" or "getMore" or "insert" or "update" or "delete")
            {
                _commands.Enqueue(started.CommandName);
            }
        });

    private static RulePlugin Plugin(string version, string script = "definePlugin({});") =>
        RulePlugin.Install(
            PluginManifest.Create(
                Dnd,
                PluginVersion.From(version),
                ApiVersion.From("1.0"),
                new Dictionary<string, string> { ["en"] = "D&D", ["de"] = "D&D" },
                ["en", "de"],
                "proprietary"),
            $$"""{"id":"dnd-2024","version":"{{version}}"}""",
            script,
            """{"entries":[]}""",
            WorldFactory.CreatedAt);

    private sealed class Server
    {
        public Server(IMongoDatabase database, IClock clock)
        {
            Cache = new RulesContentCache(database, new ContentPackWriteLock(), clock, NullLogger<RulesContentCache>.Instance);
            Compendium = new CachedCompendiumRepository(new MongoCompendiumRepository(database, new CompendiumEntryCache()), Cache);
            Packs = new CachedContentPackRepository(new MongoContentPackRepository(database, new ContentPackCache()), Cache);
            Replacements = new CachedEntryReplacementRepository(new MongoEntryReplacementRepository(database), Cache);
            Plugins = new CachedRulePluginRepository(new MongoRulePluginRepository(database, new RulePluginCache()), Cache);
        }

        public RulesContentCache Cache { get; }

        public CachedCompendiumRepository Compendium { get; }

        public CachedContentPackRepository Packs { get; }

        public CachedEntryReplacementRepository Replacements { get; }

        public CachedRulePluginRepository Plugins { get; }
    }
}
