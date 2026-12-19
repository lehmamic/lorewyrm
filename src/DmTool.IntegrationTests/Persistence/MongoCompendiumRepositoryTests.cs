using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Testing;
using MongoDB.Driver;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCompendiumRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly RuleSystemId Dnd = RuleSystemId.From("dnd-2024");

    private static readonly SourceAccess WithBook = new(new HashSet<BookId> { BookId.Of(Dnd, Book) });

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresAndLoadsAnEntryWithAllItsParts()
    {
        var (repository, _) = await CreateAsync();
        var entry = Entry(
            sources: [new EntrySource(Book, SourceKind.Book, 12), new EntrySource(Srd, SourceKind.Srd, null)],
            variants: [new EntryVariant(Srd, SourceKind.Srd, Text("Ember Dart"), Text("Open.", "Offen."))],
            tags: ["evocation"],
            image: Image(),
            prerequisites: """{"value":"int","min":13}""");

        await repository.SaveAsync([entry], Token);
        var loaded = Assert.Single(await repository.FindByIdsAsync([entry.Id], Token));

        Assert.Equal(entry.Name.Texts, loaded.Name.Texts);
        Assert.Equal(entry.Description!.Texts, loaded.Description!.Texts);
        Assert.Equal(entry.Sources, loaded.Sources);
        Assert.Equal("Offen.", Assert.Single(loaded.Variants).Description.Texts["de"]);
        Assert.Equal(entry.Image!.ImageId, loaded.Image!.ImageId);
        Assert.Equal(entry.Image.Alt!.Texts, loaded.Image.Alt!.Texts);
        Assert.Equal(entry.Rules, loaded.Rules);
        Assert.Equal(entry.Tags, loaded.Tags);
        Assert.Equal((entry.SchemaVersion, entry.ContentHash, entry.PackId), (loaded.SchemaVersion, loaded.ContentHash, loaded.PackId));
        Assert.Equal(entry.Id, Assert.Single(await repository.ListByImageAsync(entry.Image.ImageId, Token)).Id);
    }

    [Fact]
    public async Task SearchFiltersBySystemTypeAndNameAndSkipsRemovedEntries()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry("dnd-2024:spell:ember-dart", name: Text("Ember Dart", "Glutpfeil")),
                Entry("dnd-2024:spell:frost-veil", name: Text("Frost Veil", "Frostschleier")),
                Entry("dnd-2024:monster:cave-toad", name: Text("Cave Toad", "Höhlenkröte")),
                Entry("dnd-2024:spell:old-spell", removedAt: WorldFactory.CreatedAt),
                Entry("mausritter:item:twig-spear", pack: "mausritter-sample", name: Text("Twig Spear")),
            ],
            Token);

        var spells = await repository.SearchAsync(new CompendiumSearch(Dnd, WithBook, ["spell"], null, 0, 10), Token);
        var german = await repository.SearchAsync(new CompendiumSearch(Dnd, WithBook, [], "HÖHLEN", 0, 10), Token);
        var paged = await repository.SearchAsync(new CompendiumSearch(Dnd, WithBook, [], null, 1, 1), Token);

        Assert.Equal(["dnd-2024:spell:ember-dart", "dnd-2024:spell:frost-veil"], spells.Entries.Select(entry => entry.Id.Value));
        Assert.Equal(2, spells.TotalCount);
        Assert.Equal(["dnd-2024:monster:cave-toad"], german.Entries.Select(entry => entry.Id.Value));
        Assert.Equal(("dnd-2024:spell:ember-dart", 3), (Assert.Single(paged.Entries).Id.Value, paged.TotalCount));
    }

    [Fact]
    public async Task SearchFindsAndCountsExactlyTheEntriesThatAreNotLocked()
    {
        var (repository, _) = await CreateAsync();
        string[] sources = [Srd, Book, "second-book"];
        var entries =
            (from main in sources
             from second in sources
             from variant in sources.Prepend(null)
             select Entry(
                 $"dnd-2024:spell:{main}-{second}-{variant ?? "none"}",
                 name: Text($"{main}-{second}-{variant ?? "none"}"),
                 sources: [Source(main), Source(second)],
                 variants: variant is null ? [] : [new EntryVariant(variant, KindOf(variant), null, Text("Variant."))]))
            .ToArray();
        await repository.SaveAsync(entries, Token);

        foreach (var books in new string[][] { [], ["dnd-2024:sample-book"], ["dnd-2024:second-book"], ["dnd-2024:sample-book", "dnd-2024:second-book"], ["mausritter:sample-book"] })
        {
            var access = new SourceAccess(books.Select(BookId.From).ToHashSet());

            var page = await repository.SearchAsync(new CompendiumSearch(Dnd, access, [], null, 0, 100), Token);

            var expected = entries.Where(entry => !entry.IsLocked(access)).Select(entry => entry.Id.Value).Order(StringComparer.Ordinal);
            Assert.Equal(expected, page.Entries.Select(entry => entry.Id.Value));
            Assert.Equal(page.Entries.Count, page.TotalCount);

            var names = await repository.ListNamesAsync(Dnd, access, Token);
            Assert.Equal(expected, names.Select(name => name.Id.Value).Order(StringComparer.Ordinal));
            Assert.All(names, name => Assert.NotNull(name.Select(access)));
        }
    }

    [Fact]
    public async Task CountsEveryEntryOncePerSourceWithoutRemovedOnes()
    {
        var database = mongo.NewDatabase();
        var entries = new MongoCompendiumRepository(database);
        await entries.SaveAsync(
            [
                Entry("dnd-2024:spell:a", sources: [Source(Book), Source(Book), Source("second-book")]),
                Entry("dnd-2024:spell:b", sources: [Source(Book)], variants: [new EntryVariant(Srd, SourceKind.Srd, null, Text("Open."))]),
                Entry("dnd-2024:spell:c", sources: [Source(Book)], removedAt: WorldFactory.CreatedAt),
                Entry("mausritter:item:d", pack: "mausritter-sample", sources: [Source(Book)]),
            ],
            Token);

        var counts = await new MongoContentPackRepository(database).CountEntriesBySourceAsync(Token);

        Assert.Equal(
            new Dictionary<string, int>
            {
                [$"dnd-2024:{Book}"] = 2,
                ["dnd-2024:second-book"] = 1,
                [$"dnd-2024:{Srd}"] = 1,
                [$"mausritter:{Book}"] = 1,
            },
            counts.ToDictionary(count => count.Key.Value, count => count.Value));
    }

    [Fact]
    public async Task ListsTheNamesOfOpenEntriesWithTheNameOfTheirVariant()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry("dnd-2024:spell:a", variants: [new EntryVariant(Srd, SourceKind.Srd, Text("Open Dart", "Offener Pfeil"), Text("Open."))]),
                Entry("dnd-2024:spell:b"),
                Entry("dnd-2024:spell:c", sources: [Source(Srd)], removedAt: WorldFactory.CreatedAt),
            ],
            Token);

        var open = Assert.Single(await repository.ListNamesAsync(Dnd, SourceAccess.OnlyOpen, Token));

        Assert.Equal("Offener Pfeil", open.Select(SourceAccess.OnlyOpen)!.Texts["de"]);
        Assert.Equal("Glutpfeil", open.Select(WithBook)!.Texts["de"]);
        Assert.Equal(2, (await repository.ListNamesAsync(Dnd, WithBook, Token)).Count);
    }

    [Fact]
    public async Task SortsByTheNameInTheRequestedLanguage()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry("dnd-2024:spell:a", name: Text("Alarm", "Zeter")),
                Entry("dnd-2024:spell:b", name: Text("Zone", "Öffnung")),
                Entry("dnd-2024:spell:c", name: Text("Mirror"), untranslated: ["de"]),
                Entry("dnd-2024:spell:d", name: Text("Light", "Pein")),
            ],
            Token);

        async Task<string> Order(string locale) =>
            string.Concat((await repository.SearchAsync(
                    new CompendiumSearch(Dnd, WithBook, [], null, 0, 10, Locale: locale), Token))
                .Entries.Select(entry => entry.Id.Slug));

        Assert.Equal("adcb", await Order("en"));
        Assert.Equal("cbda", await Order("de"));
        Assert.Equal("cbda", await Order("de-CH"));
    }

    [Fact]
    public async Task FiltersByAllTagsAndByAnyTag()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry("dnd-2024:spell:a", name: Text("A"), tags: ["wizard", "level-1"]),
                Entry("dnd-2024:spell:b", name: Text("B"), tags: ["wizard", "level-2"]),
                Entry("dnd-2024:spell:c", name: Text("C"), tags: ["wizard", "level-3"]),
                Entry("dnd-2024:spell:d", name: Text("D"), tags: ["cleric", "level-1"]),
                Entry("dnd-2024:spell:e", name: Text("E")),
            ],
            Token);

        async Task<string> Find(string[]? tags, string[]? anyTags) =>
            string.Concat((await repository.SearchAsync(
                    new CompendiumSearch(Dnd, WithBook, ["spell"], null, 0, 10, Tags: tags, AnyTags: anyTags), Token))
                .Entries.Select(entry => entry.Id.Slug));

        Assert.Equal("ab", await Find(["wizard"], ["level-1", "level-2"]));
        Assert.Equal("a", await Find(["wizard", "level-1"], null));
        Assert.Equal("ad", await Find(null, ["level-1"]));
        Assert.Equal("abcde", await Find([], []));
    }

    [Fact]
    public async Task FiltersAndCountsFacetsOfOpenEntries()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry("dnd-2024:spell:a", facets: [new EntryFacet("level", "0"), new EntryFacet("school", "evocation")]),
                Entry("dnd-2024:spell:b", facets: [new EntryFacet("level", "1"), new EntryFacet("school", "evocation")]),
                Entry("dnd-2024:spell:c", sources: [Source("second-book")], facets: [new EntryFacet("level", "1")]),
                Entry("dnd-2024:monster:d", facets: [new EntryFacet("level", "1")]),
                Entry("dnd-2024:spell:e", removedAt: WorldFactory.CreatedAt, facets: [new EntryFacet("level", "1")]),
            ],
            Token);

        async Task<int> Count(params FacetFilter[] facets) =>
            (await repository.SearchAsync(new CompendiumSearch(Dnd, WithBook, ["spell"], null, 0, 10, facets), Token)).TotalCount;

        Assert.Equal(1, await Count(new FacetFilter("level", ["1"])));
        Assert.Equal(2, await Count(new FacetFilter("level", ["0", "1"]), new FacetFilter("school", ["evocation"])));
        Assert.Equal(0, await Count(new FacetFilter("level", ["1"]), new FacetFilter("school", ["illusion"])));

        var counts = await repository.CountAsync(Dnd, WithBook, "spell", Token);
        Assert.Equal((2, 1), (counts.Types["spell"], counts.Types["monster"]));
        Assert.Equal(
            (1, 1, 2),
            (counts.Facets[new("level", "0")], counts.Facets[new("level", "1")], counts.Facets[new("school", "evocation")]));
    }

    [Fact]
    public async Task EntriesStoredBeforeFacetsAndSortNamesStillLoad()
    {
        var (repository, database) = await CreateAsync();
        await repository.SaveAsync([Entry("dnd-2024:spell:b"), Entry("dnd-2024:spell:a")], Token);
        var update = Builders<CompendiumEntryDocument>.Update.Unset(entry => entry.FacetValues).Unset(entry => entry.SortNames);
        await database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName)
            .UpdateManyAsync(_ => true, update, cancellationToken: Token);

        var page = await repository.SearchAsync(new CompendiumSearch(Dnd, WithBook, [], null, 0, 10), Token);

        Assert.Equal(["a", "b"], page.Entries.Select(entry => entry.Id.Slug));
        Assert.All(page.Entries, entry => Assert.Empty(entry.Facets));
        Assert.Equal(2, (await repository.CountAsync(Dnd, WithBook, "spell", Token)).Types["spell"]);
    }

    [Fact]
    public async Task SavingAgainReplacesTheEntry()
    {
        var (repository, database) = await CreateAsync();
        var entry = Entry();
        await repository.SaveAsync([entry], Token);
        entry.MarkRemoved(WorldFactory.CreatedAt);

        await repository.SaveAsync([entry], Token);

        var entries = database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);
        Assert.Equal(1, await entries.CountDocumentsAsync(_ => true, cancellationToken: Token));
        Assert.True(Assert.Single(await repository.ListByPackAsync(entry.PackId, Token)).IsRemoved);
    }

    [Fact]
    public async Task CreatesTheSearchIndexes()
    {
        var (_, database) = await CreateAsync();

        var indexes = await (await database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName)
            .Indexes.ListAsync(Token)).ToListAsync(Token);

        Assert.Superset(
            new HashSet<string> { "system_type", "pack", "image" },
            indexes.Select(index => index["name"].AsString).ToHashSet());
    }

    [Fact]
    public async Task StoresAndLoadsAContentPack()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoContentPackRepository(database);
        var pack = new ContentPack(
            ContentPackId.From("dnd-2024-sample"),
            Dnd,
            "1.0.0",
            "en",
            ["en", "de"],
            [new ContentSource(Book, SourceKind.Book, Text("Sample Handbook", "Beispiel-Handbuch"), "proprietary", null)],
            "hash",
            5,
            WorldFactory.CreatedAt,
            [new FacetDefinition("spell", "level", Text("Level", "Grad"), [new FacetValueLabel("0", Text("Cantrip", "Zaubertrick"))])]);

        await repository.SaveAsync(pack, Token);
        await repository.SaveAsync(pack, Token);
        var loaded = await repository.FindByIdAsync(pack.Id, Token);
        Assert.Equal(pack.Id, Assert.Single(await repository.ListAsync(Token)).Id);

        Assert.NotNull(loaded);
        Assert.Equal((pack.Version, pack.ContentHash, pack.EntryCount), (loaded.Version, loaded.ContentHash, loaded.EntryCount));
        Assert.Equal(SourceKind.Book, Assert.Single(loaded.Sources).Kind);
        var facet = Assert.Single(loaded.Facets);
        Assert.Equal(("spell", "level", "Zaubertrick"), (facet.Type, facet.Key, Assert.Single(facet.Values).Label.Texts["de"]));
        Assert.Equal(1, await database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName)
            .CountDocumentsAsync(_ => true, cancellationToken: Token));
    }

    private static SourceKind KindOf(string source) => source == Srd ? SourceKind.Srd : SourceKind.Book;

    private static EntrySource Source(string source) => new(source, KindOf(source), null);

    private async Task<(ICompendiumRepository Repository, IMongoDatabase Database)> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new CompendiumEntryIndexes().CreateAsync(database, Token);
        return (new MongoCompendiumRepository(database), database);
    }
}
