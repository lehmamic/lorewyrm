using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCompendiumRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly RuleSystemId Dnd = RuleSystemId.From("dnd-2024");

    private static readonly SourceAccess WithBook = new(new HashSet<BookId> { BookId.Of(Dnd, Book) });

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ARetiredLayerIsStoredAndOneWithoutTheFieldReadsAsLive()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var entry = Entry();
        var pack = ContentPackId.From("dnd-2024-sample");
        await repository.SaveAsync([entry.WithRetired(pack, WorldFactory.CreatedAt)], Token);

        var retired = Assert.Single(await repository.FindByIdsAsync([entry.Id], Token));
        Assert.Equal(WorldFactory.CreatedAt, retired.LayerOf(pack)!.RetiredAt);
        Assert.Empty(await repository.ListNamesAsync(Dnd, WithBook, Token));

        await repository.SaveAsync([entry], Token);
        await database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName).UpdateManyAsync(
            new BsonDocument(),
            new BsonDocument("$unset", new BsonDocument("layers.$[].retiredAt", string.Empty)),
            cancellationToken: Token);

        Assert.False(Assert.Single(await repository.FindByIdsAsync([entry.Id], Token)).IsRemoved);

        var packs = new MongoContentPackRepository(database, new ContentPackCache());
        await packs.SaveAsync(ContentPackFactory.Pack("1.0.0").Retire(WorldFactory.CreatedAt), Token);
        Assert.True((await packs.FindByIdAsync(pack, Token))!.IsRetired);
        await database.GetCollection<BsonDocument>(ContentPackDocument.CollectionName).UpdateManyAsync(
            new BsonDocument(), new BsonDocument("$unset", new BsonDocument("retirement", string.Empty)), cancellationToken: Token);
        Assert.Null((await packs.FindByIdAsync(pack, Token))!.Retirement);

        var released = ContentPackFactory.Pack("1.0.0", origin: PackOrigin.Plugin).ReleaseFromPlugin(WorldFactory.CreatedAt);
        await packs.SaveAsync(released, Token);
        Assert.Equal(WorldFactory.CreatedAt, (await packs.FindByIdAsync(pack, Token))!.ReleasedByPluginAt);
        await database.GetCollection<BsonDocument>(ContentPackDocument.CollectionName).UpdateManyAsync(
            new BsonDocument(), new BsonDocument("$unset", new BsonDocument("releasedByPluginAt", string.Empty)),
            cancellationToken: Token);
        Assert.True((await packs.FindByIdAsync(pack, Token))!.ComesWithPlugin);
    }

    [Fact]
    public async Task ARelatedEntryCountsOnlyWithWhatItsShownViewNames()
    {
        var repository = new MongoCompendiumRepository(mongo.NewDatabase(), new CompendiumEntryCache());
        var named = new EntryFacet("crafts", "dnd-2024:craft:grafter");
        await repository.SaveAsync(
            [
                Layered("dnd-2024:spell:only-in-the-book", SrdLayer(facets: []), Layer(facets: [named])),
                Layered("dnd-2024:spell:only-in-the-open", SrdLayer(facets: [named]), Layer(facets: [])),
                Entry("dnd-2024:path:of-another-type", facets: [named]),
            ],
            Token);

        async Task<IReadOnlyList<(string, EntryFacet)>> Related(SourceAccess access) =>
        [
            .. (await repository.ListRelatedAsync(Dnd, access, "spell", [named], Token))
                .Select(entry => (entry.Id.Value, Assert.Single(entry.Facets))),
        ];

        Assert.Equal([("dnd-2024:spell:only-in-the-open", named)], await Related(SourceAccess.OnlyOpen));
        Assert.Equal([("dnd-2024:spell:only-in-the-book", named)], await Related(WithBook));
    }

    [Fact]
    public async Task ListsTheReplacementsOfASystemWithTheActiveIds()
    {
        var database = mongo.NewDatabase();
        await new CompendiumEntryIndexes().CreateAsync(database, Token);
        var repository = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var former = CompendiumEntryId.From("dnd-2024:spell:former");
        var removed = CompendiumEntryId.From("dnd-2024:spell:removed");
        var renamed = CompendiumEntryId.From("dnd-2024:spell:renamed");
        var other = CompendiumEntryId.From("chess:spell:renamed");
        await repository.SaveAsync(
            [
                Layered(renamed.Value, Layer() with { Replaces = [removed, former] }),
                Entry(removed.Value, removedAt: WorldFactory.CreatedAt),
                Layered(other.Value, Layer() with { Replaces = [CompendiumEntryId.From("chess:spell:former")] }),
                Entry(),
            ],
            Token);

        var replacements = await repository.ListReplacementsAsync(Dnd, [], Token);

        Assert.Equal(
            [new ReplacementClaim(renamed, removed, true), new ReplacementClaim(renamed, former, true)], replacements.Claims);
        Assert.Equal([renamed], replacements.Active);
        Assert.Equal([removed, former], Assert.Single(await repository.FindByIdsAsync([renamed], Token)).Layers[0].Replaces);
        var indexes = await (await database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName)
            .Indexes.ListAsync(Token)).ToListAsync(Token);
        Assert.Contains(indexes, index => index["name"] == "replacements");
    }

    [Fact]
    public async Task ADocumentWithoutReplacementsHasNoneAndNoField()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var entry = Entry();
        await repository.SaveAsync([entry], Token);

        var stored = await database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName)
            .Find(new BsonDocument()).SingleAsync(Token);

        Assert.False(stored["layers"][0].AsBsonDocument.Contains("replaces"));
        Assert.Empty(Assert.Single(await repository.FindByIdsAsync([entry.Id], Token)).Layers[0].Replaces);
    }

    [Fact]
    public async Task ADocumentWithoutSummariesHasNoFieldAndStillReads()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var entry = Entry(variants: [new EntryVariant(Srd, SourceKind.Srd, null, Text("Open."))]);
        await repository.SaveAsync([entry], Token);

        var stored = await database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName)
            .Find(new BsonDocument()).SingleAsync(Token);
        var loaded = Assert.Single(await repository.FindByIdsAsync([entry.Id], Token));

        var layer = stored["layers"][0].AsBsonDocument;
        Assert.False(layer.Contains("summary"));
        Assert.False(layer["variants"][0].AsBsonDocument.Contains("summary"));
        Assert.Equal((null, null), (loaded.MainLayer.Summary, Assert.Single(loaded.MainLayer.Variants).Summary));
    }

    [Fact]
    public async Task StoresAndLoadsAnEntryWithAllItsParts()
    {
        var (repository, _) = await CreateAsync();
        var entry = Entry(
            sources: [new EntrySource(Book, SourceKind.Book, 12), new EntrySource(Srd, SourceKind.Srd, null)],
            variants:
            [
                new EntryVariant(Srd, SourceKind.Srd, Text("Ember Dart"), Text("Open.", "Offen."), Text("Short.", "Kurz."))
                {
                    Forms = Forms(["Open Darts"], ["Open"]),
                },
            ],
            forms: Forms(["Glutpfeile"], ["Glut"], "de"),
            summary: Text("Book short.", "Buch kurz."),
            tags: ["evocation"],
            image: Image(),
            prerequisites: """{"value":"int","min":13}""");

        await repository.SaveAsync([entry], Token);
        var loaded = Assert.Single(await repository.FindByIdsAsync([entry.Id], Token));

        var (expected, actual) = (entry.MainLayer, loaded.MainLayer);
        Assert.Equal(expected.Name.Texts, actual.Name.Texts);
        Assert.Equal(expected.Description!.Texts, actual.Description!.Texts);
        Assert.Equal(expected.Sources, actual.Sources);
        Assert.Equal("Offen.", Assert.Single(actual.Variants).Description.Texts["de"]);
        Assert.Equal("Kurz.", Assert.Single(actual.Variants).Summary!.Texts["de"]);
        Assert.Equal(expected.Summary!.Texts, actual.Summary!.Texts);
        Assert.Equal(["Glutpfeile", "Glut"], actual.Forms.All);
        Assert.Equal(["Open Darts", "Open"], Assert.Single(actual.Variants).Forms.All);
        Assert.Equal(expected.Image!.ImageId, actual.Image!.ImageId);
        Assert.Equal(expected.Image.Alt!.Texts, actual.Image.Alt!.Texts);
        Assert.Equal(expected.Rules, actual.Rules);
        Assert.Equal(expected.Tags, actual.Tags);
        Assert.Equal(
            (expected.SchemaVersion, expected.ContentHash, expected.PackId, expected.Origin, expected.FirstImportedAt),
            (actual.SchemaVersion, actual.ContentHash, actual.PackId, actual.Origin, actual.FirstImportedAt));
        Assert.Equal(entry.Id, Assert.Single(await repository.ListByImageAsync(expected.Image.ImageId, Token)).Id);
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
            Assert.All(names, name => Assert.Equal(
                entries.Single(entry => entry.Id == name.Id).Read(access).Name.Texts, name.Name.Texts));
        }
    }

    [Fact]
    public async Task EveryAnswerFollowsTheOrderOfTheBooks()
    {
        var (repository, _) = await CreateAsync();
        string[][] shapes = [["a"], ["b"], ["c"], ["a", "b"], ["b", "a"], ["a", "b", "c"], ["c", "b"], [Srd, "a", "b"], [Srd, "c"], [Srd]];
        var entries = shapes
            .Select(sources => Layered(
                $"dnd-2024:spell:{string.Join('-', sources)}",
                [
                    .. sources.Select((source, index) => Layer(
                        $"pack-{source}",
                        [Source(source)],
                        name: Text($"{source} {string.Join('-', sources)}"),
                        tags: [source],
                        facets: [new EntryFacet("book", source)],
                        firstImportedAt: WorldFactory.CreatedAt + Duration.FromMinutes(index)) with { IsUnlisted = source == "b" }),
                ]))
            .ToArray();
        await repository.SaveAsync(entries, Token);

        foreach (var tiers in new string[][][] { [["a", "b", "c"]], [["b"], ["a"]], [["a"], ["b"]], [["c"], ["a", "b"]], [["b", "c"], ["a"]], [["c"], ["b"], ["a"]] })
        {
            var access = new SourceAccess(
                [.. tiers.Select(IReadOnlySet<BookId> (tier) => tier.Select(book => BookId.Of(Dnd, book)).ToHashSet())]);
            var expected = entries.Where(entry => !entry.IsLocked(access)).Select(entry => entry.Read(access)).ToArray();

            var all = await repository.SearchAsync(new CompendiumSearch(Dnd, access, [], null, 0, 100), Token);
            Assert.Equal(
                expected.OrderBy(entry => entry.Name.Texts["en"], StringComparer.Ordinal).Select(entry => entry.Id),
                all.Entries.Select(entry => entry.Id));

            var listed = await repository.SearchAsync(new CompendiumSearch(Dnd, access, [], null, 0, 100, HideUnlisted: true), Token);
            Assert.Equal(
                expected.Where(entry => entry.TextSource != "b").Select(entry => entry.Id).ToHashSet(),
                listed.Entries.Select(entry => entry.Id).ToHashSet());

            foreach (var source in new[] { "a", "b", "c", Srd })
            {
                var ids = expected.Where(entry => entry.TextSource == source).Select(entry => entry.Id).ToHashSet();
                var byFacet = await repository.SearchAsync(
                    new CompendiumSearch(Dnd, access, [], null, 0, 100, [new FacetFilter("book", [source])]), Token);
                var byTag = await repository.SearchAsync(new CompendiumSearch(Dnd, access, [], null, 0, 100, Tags: [source]), Token);
                Assert.Equal(ids, byFacet.Entries.Select(entry => entry.Id).ToHashSet());
                Assert.Equal(ids, byTag.Entries.Select(entry => entry.Id).ToHashSet());
                Assert.Equal(ids.Count, byTag.TotalCount);
            }

            var counts = await repository.CountAsync(Dnd, access, "spell", Token);
            Assert.Equal(
                expected.CountBy(entry => entry.TextSource).ToDictionary(count => count.Key!, count => count.Value),
                counts.Facets.ToDictionary(count => count.Key.Value, count => count.Value));

            var names = await repository.ListNamesAsync(Dnd, access, Token);
            Assert.Equal(
                expected.ToDictionary(entry => entry.Id, entry => entry.Name.Texts["en"]),
                names.ToDictionary(name => name.Id, name => name.Name.Texts["en"]));
        }
    }

    [Fact]
    public async Task ListsOnlyEntriesWithTwoOpenBooksInTwoPacks()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Layered("dnd-2024:spell:both", Layer("pack-a", [Source("a")]), Layer("pack-b", [Source("b")])),
                Layered("dnd-2024:spell:same-book", Layer("pack-a", [Source("a")]), Layer("pack-b", [Source("a")])),
                Layered("dnd-2024:spell:one-pack", Layer("pack-a", [Source("a"), Source("b")])),
                Layered("dnd-2024:spell:srd", Layer("pack-a", [Source("a")]), SrdLayer()),
                Layered("dnd-2024:spell:closed", Layer("pack-a", [Source("a")]), Layer("pack-c", [Source("c")])),
                Layered("dnd-2024:spell:gone", Layer("pack-a", [Source("a")]), Layer("pack-b", [Source("b")], removedAt: WorldFactory.CreatedAt)),
            ],
            Token);

        var access = new SourceAccess(new HashSet<BookId> { BookId.Of(Dnd, "a"), BookId.Of(Dnd, "b") });

        Assert.Equal(["dnd-2024:spell:both"], (await repository.ListIdsInSeveralBooksAsync(Dnd, access, Token)).Select(id => id.Value));
    }

    [Fact]
    public async Task CountsEveryEntryOncePerSourceWithoutRemovedOnes()
    {
        var database = mongo.NewDatabase();
        var entries = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        await entries.SaveAsync(
            [
                Entry("dnd-2024:spell:a", sources: [Source(Book), Source(Book), Source("second-book")]),
                Entry("dnd-2024:spell:b", sources: [Source(Book)], variants: [new EntryVariant(Srd, SourceKind.Srd, null, Text("Open."))]),
                Entry("dnd-2024:spell:c", sources: [Source(Book)], removedAt: WorldFactory.CreatedAt),
                Entry("mausritter:item:d", pack: "mausritter-sample", sources: [Source(Book)]),
            ],
            Token);

        var counts = await new MongoContentPackRepository(database, new ContentPackCache()).CountEntriesBySourceAsync(Token);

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
    public async Task CountsTheEntriesOfAPackPerTypeAcrossLayersAndOldDocuments()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var gone = WorldFactory.CreatedAt;
        await repository.SaveAsync(
            [
                Layered("dnd-2024:spell:a", Layer("pack-a", [Source("a")]), Layer("pack-b", [Source("b")])),
                Layered("dnd-2024:spell:b", Layer("pack-a", [Source("a")], removedAt: gone), Layer("pack-b", [Source("b")])),
                Layered("dnd-2024:feat:c", Layer("pack-a", [Source("a")])).WithRetired(ContentPackId.From("pack-a"), gone),
                Layered("dnd-2024:spell:old", Layer("pack-c", [Source("c")])),
                Layered("dnd-2024:spell:old-and-gone", Layer("pack-c", [Source("c")], removedAt: gone)),
            ],
            Token);
        await database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName).UpdateManyAsync(
            Builders<BsonDocument>.Filter.Regex("_id", new BsonRegularExpression(":old")),
            new BsonDocument("$unset", new BsonDocument("layers", string.Empty)),
            cancellationToken: Token);

        var counts = await repository.CountByPackAndTypeAsync(Token);

        Assert.Equal(
            [
                ("pack-a", "feat", new EntryCount(1, 1)), ("pack-a", "spell", new EntryCount(1, 1)),
                ("pack-b", "spell", new EntryCount(2, 2)), ("pack-c", "spell", new EntryCount(1, 1)),
            ],
            counts.SelectMany(pack => pack.Value.Select(type => (pack.Key.Value, type.Key, type.Value)))
                .OrderBy(count => (count.Item1, count.Key)));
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
        var withBook = await repository.ListNamesAsync(Dnd, WithBook, Token);

        Assert.Equal("Offener Pfeil", open.Name.Texts["de"]);
        Assert.Equal(["Glutpfeil", "Glutpfeil"], withBook.Select(entry => entry.Name.Texts["de"]));
    }

    [Fact]
    public async Task ListsTheFormsOfTheViewThatNamesTheEntry()
    {
        var (repository, _) = await CreateAsync();
        var bookForms = Forms(["Book Darts"], ["Book"]);
        await repository.SaveAsync(
            [
                Entry(
                    "dnd-2024:spell:own",
                    forms: bookForms,
                    variants: [new EntryVariant(Srd, SourceKind.Srd, null, Text("Open.")) { Forms = Forms(["Open Darts"], ["Open"]) }]),
                Entry("dnd-2024:spell:bare", forms: bookForms, variants: [new EntryVariant(Srd, SourceKind.Srd, null, Text("Open."))]),
                Entry("dnd-2024:spell:closed", forms: bookForms),
            ],
            Token);

        async Task<IEnumerable<string>> FormsOf(SourceAccess access) =>
            (await repository.ListNamesAsync(Dnd, access, Token))
                .OrderBy(name => name.Id.Value, StringComparer.Ordinal)
                .Select(name => $"{name.Id.Slug}:{string.Join('|', name.Forms.All)}");

        Assert.Equal(["bare:", "own:Open Darts|Open"], await FormsOf(SourceAccess.OnlyOpen));
        Assert.Equal(["bare:Book Darts|Book", "closed:Book Darts|Book", "own:Book Darts|Book"], await FormsOf(WithBook));
    }

    [Fact]
    public async Task ADocumentWithoutFormsHasNoFieldAndStillReads()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var entry = Entry(variants: [new EntryVariant(Srd, SourceKind.Srd, null, Text("Open."))]);
        await repository.SaveAsync([entry], Token);

        var stored = await database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName)
            .Find(new BsonDocument()).SingleAsync(Token);

        var layer = stored["layers"][0].AsBsonDocument;
        BsonDocument[] documents =
        [
            layer,
            layer["variants"][0].AsBsonDocument,
            .. stored["searchViews"].AsBsonArray.Select(view => view.AsBsonDocument),
        ];
        Assert.All(documents, document => Assert.False(document.Contains("wordForms") || document.Contains("listForms")));
        Assert.Empty(Assert.Single(await repository.FindByIdsAsync([entry.Id], Token)).MainLayer.Forms.All);
        Assert.Empty(Assert.Single(await repository.ListNamesAsync(Dnd, SourceAccess.OnlyOpen, Token)).Forms.All);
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
    public async Task SortsAVariantWithoutTheRequestedLanguageByItsShownName()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry("dnd-2024:spell:a", name: Text("Alarm", "Anfang"), sources: [Source(Srd)]),
                Entry(
                    "dnd-2024:spell:b",
                    name: Text("Secret Flame", "Geheime Flamme"),
                    variants: [new EntryVariant(Srd, SourceKind.Srd, Text("Mirror"), Text("Open."))]),
                Entry("dnd-2024:spell:c", name: Text("Zone", "Zone"), sources: [Source(Srd)]),
            ],
            Token);

        var page = await repository.SearchAsync(
            new CompendiumSearch(Dnd, SourceAccess.OnlyOpen, [], null, 0, 10, Locale: "de"), Token);

        Assert.Equal("abc", string.Concat(page.Entries.Select(entry => entry.Id.Slug)));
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
        Assert.Equal((2, 1), (counts.Types["spell"].All, counts.Types["monster"].All));
        Assert.Equal(
            (1, 1, 2),
            (counts.Facets[new("level", "0")], counts.Facets[new("level", "1")], counts.Facets[new("school", "evocation")]));
    }

    [Fact]
    public async Task HidesAndCountsUnlistedEntriesByTheLayerThatIsShown()
    {
        var (repository, database) = await CreateAsync();
        await repository.SaveAsync(
            [
                Layered("dnd-2024:spell:a", SrdLayer(name: Text("A"))),
                Layered("dnd-2024:spell:b", SrdLayer(name: Text("B")) with { IsUnlisted = true, Facets = [new EntryFacet("level", "1")] }),
                Layered("dnd-2024:spell:c", SrdLayer(name: Text("C")) with { IsUnlisted = true }, Layer(name: Text("C"))),
                Layered("dnd-2024:spell:d", SrdLayer(name: Text("D")), Layer(name: Text("D")) with { IsUnlisted = true }),
            ],
            Token);
        async Task<string> Find(SourceAccess access, bool hide = true) =>
            string.Concat((await repository.SearchAsync(
                    new CompendiumSearch(Dnd, access, ["spell"], null, 0, 10, HideUnlisted: hide), Token))
                .Entries.Select(entry => entry.Id.Slug));

        Assert.Equal(("ad", "ac"), (await Find(SourceAccess.OnlyOpen), await Find(WithBook)));
        Assert.Equal("abcd", await Find(SourceAccess.OnlyOpen, hide: false));
        var counts = await repository.CountAsync(Dnd, WithBook, "spell", Token);
        Assert.Equal(new EntryCount(4, 2), counts.Types["spell"]);
        Assert.Equal(1, counts.Facets[new("level", "1")]);

        var byPack = (await repository.CountByPackAndTypeAsync(Token)).Values.SelectMany(types => types.Values).ToArray();
        Assert.Equal((6, 3), (byPack.Sum(count => count.All), byPack.Sum(count => count.All - count.Listed)));

        var documents = await database.GetCollection<BsonDocument>(CompendiumEntryDocument.CollectionName)
            .Find(Builders<BsonDocument>.Filter.Eq("_id", "dnd-2024:spell:a")).SingleAsync(Token);
        Assert.DoesNotContain("IsUnlisted", documents.ToJson(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ADocumentAnOldServerWroteIsReadAsOneLayer()
    {
        var (repository, database) = await CreateAsync();
        var entry = Entry(facets: [new EntryFacet("level", "0")]);
        await repository.SaveAsync([entry], Token);
        await RemoveLayersAsync(database);

        var loaded = Assert.Single(await repository.FindByIdsAsync([entry.Id], Token));

        var layer = Assert.Single(loaded.Layers);
        Assert.Equal(entry.MainLayer.PackId, layer.PackId);
        Assert.Equal(entry.MainLayer.Facets, layer.Facets);
        Assert.Equal(0, (await repository.SearchAsync(new CompendiumSearch(Dnd, WithBook, [], null, 0, 10), Token)).TotalCount);
    }

    [Fact]
    public async Task AComparisonReadsEveryLayerWithoutItsTexts()
    {
        var (repository, _) = await CreateAsync();
        var book = Layer(
            variants: [new EntryVariant("other-book", SourceKind.Book, null, Text("Variant text."), Text("Short."))],
            hash: "book",
            facets: [new EntryFacet("level", "0")],
            summary: Text("Summary.", "Zusammenfassung."));
        var srd = SrdLayer(rolls: "[1]", removedAt: WorldFactory.CreatedAt);
        var entry = Layered("dnd-2024:spell:ember-dart", book, srd);
        await repository.SaveAsync([entry], Token);

        var version = Assert.Single(await repository.ListVersionsAsync(book.PackId, Token));
        Assert.Equal([book.PackId, srd.PackId], version.Layers.Select(layer => layer.PackId));
        var own = version.LayerOf(book.PackId)!;
        Assert.Equal(("book", PackOrigin.ContentPack, book.FirstImportedAt, false), (own.ContentHash, own.Origin, own.FirstImportedAt, own.IsRemoved));
        Assert.Equal(book.Facets, own.Facets);
        Assert.Equal(["other-book", Book], own.Books.Order(StringComparer.Ordinal));
        Assert.Equal((PackOrigin.Plugin, true, 0), (version.Layers[1].Origin, version.Layers[1].IsRemoved, version.Layers[1].Books.Count));
        Assert.Equal(entry.Id, Assert.Single(await repository.FindVersionsAsync([entry.Id], Token)).Id);

        var outline = Assert.Single(await repository.FindOutlinesAsync([entry.Id], Token));
        var shown = outline.CompositionOf(book.PackId)!.Shown.Layer;
        Assert.Equal(["…", "…"], shown.Description!.Texts.Values);
        Assert.Equal(["en", "de"], shown.Summary!.Texts.Keys);
        Assert.Equal(["…"], shown.Variants[0].Description.Texts.Values.Concat(shown.Variants[0].Summary!.Texts.Values).Distinct());
        Assert.Equal((book.Name.Texts["de"], book.Rules), (shown.Name.Texts["de"], shown.Rules));
    }

    [Fact]
    public async Task AComparisonReadsOnlyTheLayersOfThePacksAndOfPlugins()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Layered("dnd-2024:spell:both", Layer("wanted"), Layer("other"), SrdLayer()),
                Layered("dnd-2024:spell:other", Layer("other")),
                Layered("dnd-2024:spell:except", SrdLayer("except")),
                Layered("mausritter:spell:elsewhere", SrdLayer()),
            ],
            Token);

        var outline = Assert.Single(await repository.ListOutlinesAsync(
            Dnd, [ContentPackId.From("wanted")], [ContentPackId.From("except")], Token));

        Assert.Equal("dnd-2024:spell:both", outline.Id.Value);
        Assert.NotNull(outline.SrdOfPlugin);
        Assert.NotNull(outline.CompositionOf(ContentPackId.From("wanted")));
        Assert.Null(outline.CompositionOf(ContentPackId.From("other")));
    }

    [Fact]
    public async Task ListsTheInstalledLayersAndTheFacetDataOfASystem()
    {
        var (repository, _) = await CreateAsync();
        var former = CompendiumEntryId.From("dnd-2024:spell:former");
        await repository.SaveAsync(
            [
                Layered(
                    "dnd-2024:spell:a",
                    Layer("a-pack") with { Replaces = [former] },
                    Layer("b-pack"),
                    Layer("gone-pack", removedAt: WorldFactory.CreatedAt)),
                Entry("dnd-2024:item:plain"),
                Entry("dnd-2024:item:faceted", facets: [new EntryFacet("cost", "3")]),
                Entry("mausritter:spell:elsewhere"),
            ],
            Token);

        var installed = await repository.ListInstalledAsync(Dnd, [ContentPackId.From("b-pack")], Token);
        Assert.Equal([former], installed.Single(entry => entry.PackId.Value == "a-pack").Replaces);
        Assert.Equal(3, installed.Count);

        var data = await repository.ListFacetDataAsync(Dnd, ["spell"], Token);
        Assert.Equal(
            ["dnd-2024:item:faceted", "dnd-2024:spell:a"], data.Select(entry => entry.Id.Value).Order(StringComparer.Ordinal));
        Assert.Equal(3, data.Single(entry => entry.Id.Type == "spell").Layers.Count(layer => layer.Data == """{"level":0}"""));
    }

    [Fact]
    public async Task AComparisonReadsADocumentAnOldServerWroteAsOneLayer()
    {
        var (repository, database) = await CreateAsync();
        var entry = Entry(facets: [new EntryFacet("level", "0")]);
        var pack = entry.MainLayer.PackId;
        await repository.SaveAsync([entry], Token);
        await RemoveLayersAsync(database);

        var version = Assert.Single(Assert.Single(await repository.ListVersionsAsync(pack, Token)).Layers);
        Assert.Equal((pack, PackOrigin.ContentPack, NodaConstants.UnixEpoch), (version.PackId, version.Origin, version.FirstImportedAt));
        Assert.Equal((entry.MainLayer.ContentHash, Book), (version.ContentHash, Assert.Single(version.Books)));
        Assert.Equal(entry.MainLayer.Facets, version.Facets);
        Assert.NotNull(Assert.Single(await repository.ListOutlinesAsync(Dnd, [pack], [], Token)).CompositionOf(pack));
        Assert.Equal(pack, Assert.Single(await repository.ListInstalledAsync(Dnd, [], Token)).PackId);
        Assert.Equal(
            entry.MainLayer.Rules.Data, Assert.Single(Assert.Single(await repository.ListFacetDataAsync(Dnd, [], Token)).Layers).Data);
        Assert.Contains(entry.Id, (await repository.ListReplacementsAsync(Dnd, [entry.Id], Token)).Active);
    }

    [Fact]
    public async Task SearchCountsAndSortsByTheLayerThatIsShown()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Layered(
                    "dnd-2024:spell:a",
                    SrdLayer(name: Text("Alpha"), tags: ["free"], facets: [new EntryFacet("level", "1")]),
                    Layer(name: Text("Zeta"), tags: ["printed"], facets: [new EntryFacet("level", "2")])),
                Layered("dnd-2024:spell:b", SrdLayer(name: Text("Middle"), tags: ["free"], facets: [new EntryFacet("level", "1")])),
            ],
            Token);

        async Task<string> Find(SourceAccess access, string? level = null, string? tag = null, string? text = null)
        {
            var page = await repository.SearchAsync(
                new CompendiumSearch(
                    Dnd, access, [], text, 0, 10,
                    level is null ? null : [new FacetFilter("level", [level])],
                    Tags: tag is null ? null : [tag]),
                Token);
            Assert.Equal(page.Entries.Count, page.TotalCount);
            return string.Concat(page.Entries.Select(entry => entry.Id.Slug));
        }

        Assert.Equal(("ab", "ba"), (await Find(SourceAccess.OnlyOpen), await Find(WithBook)));
        Assert.Equal(("ab", "b"), (await Find(SourceAccess.OnlyOpen, level: "1"), await Find(WithBook, level: "1")));
        Assert.Equal(("", "a"), (await Find(SourceAccess.OnlyOpen, level: "2"), await Find(WithBook, level: "2")));
        Assert.Equal(("", "a"), (await Find(SourceAccess.OnlyOpen, tag: "printed"), await Find(WithBook, tag: "printed")));
        Assert.Equal(("ab", "b"), (await Find(SourceAccess.OnlyOpen, tag: "free"), await Find(WithBook, tag: "free")));
        Assert.Equal(("", "a"), (await Find(SourceAccess.OnlyOpen, text: "zeta"), await Find(WithBook, text: "zeta")));
        Assert.Equal(("a", "a"), (await Find(SourceAccess.OnlyOpen, text: "alpha"), await Find(WithBook, text: "alpha")));

        var closed = await repository.CountAsync(Dnd, SourceAccess.OnlyOpen, "spell", Token);
        var open = await repository.CountAsync(Dnd, WithBook, "spell", Token);
        Assert.Equal(2, closed.Facets[new("level", "1")]);
        Assert.Equal((1, 1), (open.Facets[new("level", "1")], open.Facets[new("level", "2")]));
        Assert.Equal(
            ["Middle", "Zeta"],
            (await repository.ListNamesAsync(Dnd, WithBook, Token)).Select(entry => entry.Name.Texts["en"]).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task SearchCountsAndSortsWithThePartsOfTheSrdThatTheBookLacks()
    {
        var (repository, _) = await CreateAsync();
        var order = EntryListOrder.Parse("""{"entryViews":{"spell":{"sort":["xp"]}}}""");
        var srd = SrdLayer(
            name: Text("Alpha", "Zeta"), tags: ["fire"], forms: Forms(["Alphas"], ["Alpha"]), data: """{"level":1,"xp":5}""",
            facets: [new EntryFacet("level", "1"), new EntryFacet("xp", "5")]);
        var book = Layer(name: Text("Alpha"), data: """{"level":2}""", facets: [new EntryFacet("level", "2")]);
        await repository.SaveAsync(
            [
                Layered("dnd-2024:spell:completed", srd, book),
                Layered("dnd-2024:spell:omitted", srd, book with { Omits = ["name.de", "tags", "data.xp", "wordForms"] }),
            ],
            Token);

        async Task<string> Find(string? text = null, FacetFilter? facet = null, string? tag = null, SourceAccess? access = null)
        {
            var page = await repository.SearchAsync(
                new CompendiumSearch(
                    Dnd, access ?? WithBook, ["spell"], text, 0, 10, facet is null ? null : [facet], Tags: tag is null ? null : [tag], Locale: "de"),
                Token);
            Assert.Equal(page.Entries.Count, page.TotalCount);
            return string.Join(' ', page.Entries.Select(entry => entry.Id.Slug));
        }

        Assert.Equal("omitted completed", await Find());
        Assert.Equal("omitted completed", await Find("zeta"));
        Assert.Equal("completed", await Find(tag: "fire"));
        Assert.Equal("completed", await Find(facet: new FacetFilter("xp", ["5"])));
        Assert.Equal("", await Find(facet: new FacetFilter("level", ["1"])));
        Assert.Equal("completed omitted", await Find("zeta", access: SourceAccess.OnlyOpen));

        var counts = await repository.CountAsync(Dnd, WithBook, "spell", Token);
        Assert.Equal((2, 1), (counts.Facets[new("level", "2")], counts.Facets[new("xp", "5")]));
        Assert.DoesNotContain(new EntryFacet("level", "1"), counts.Facets.Keys);

        var names = await repository.ListNamesAsync(Dnd, WithBook, Token);
        Assert.Equal(["Zeta"], names.Where(entry => entry.Name.Has("de")).Select(entry => entry.Name.Texts["de"]));
        Assert.Equal(["Alphas"], Assert.Single(names, entry => entry.Forms.WordForms.Count > 0).Forms.WordForms["en"]);

        var ordered = await repository.SearchAsync(new CompendiumSearch(Dnd, WithBook, ["spell"], null, 0, 10, Order: order), Token);
        Assert.Equal(["completed", "omitted"], ordered.Entries.Select(entry => entry.Id.Slug));
    }

    [Fact]
    public async Task SearchPagesInTheOrderOfThePluginByTheShownLayer()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Layered(
                    "dnd-2024:spell:a",
                    SrdLayer(name: Text("Alpha"), tags: ["low"], data: """{"cost":{"amount":9}}"""),
                    Layer(name: Text("Alpha"), tags: ["high"], data: """{"cost":{"amount":1}}""")),
                Layered("dnd-2024:spell:b", SrdLayer(name: Text("Bravo"), tags: ["low"], data: """{"cost":{"amount":5}}""")),
                Layered("dnd-2024:spell:c", SrdLayer(name: Text("Charlie"), tags: ["high"], data: """{"cost":{"amount":2}}""")),
                Layered("dnd-2024:spell:d", SrdLayer(name: Text("Delta"), data: "{}")),
                Layered("dnd-2024:spell:e", SrdLayer(name: Text("Echo"), tags: ["low"], data: "{}")),
            ],
            Token);
        var order = EntryListOrder.Parse(
            """
            {"entryViews":{"spell":{"groups":[
              {"id":"low","label":{"en":"Low"},"tags":["low"]},{"id":"high","label":{"en":"High"},"tags":["high"]}],
              "sort":["cost.amount"]}}}
            """);

        async Task<string> Pages(SourceAccess access)
        {
            var slugs = new List<string>();
            for (var skip = 0; skip < 5; skip += 2)
            {
                var page = await repository.SearchAsync(
                    new CompendiumSearch(Dnd, access, ["spell"], null, skip, 2, Order: order), Token);
                Assert.Equal(5, page.TotalCount);
                slugs.Add(string.Concat(page.Entries.Select(entry => entry.Id.Slug)));
            }

            return string.Join(' ', slugs);
        }

        Assert.Equal("ba ec d", await Pages(SourceAccess.OnlyOpen));
        Assert.Equal("be ac d", await Pages(WithBook));
    }

    [Fact]
    public async Task SearchDoesNotFindTheNameOrTheSlugOfAClosedBook()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry(
                    "dnd-2024:spell:secret-flame",
                    name: Text("Secret Flame", "Geheime Flamme"),
                    variants: [new EntryVariant(Srd, SourceKind.Srd, Text("Plain Flame", "Schlichte Flamme"), Text("Open."))]),
            ],
            Token);

        async Task<int> Count(SourceAccess access, string text) =>
            (await repository.SearchAsync(new CompendiumSearch(Dnd, access, [], text, 0, 10), Token)).TotalCount;

        foreach (var hidden in new[] { "secret flame", "geheime", "secret-flame" })
        {
            Assert.Equal(0, await Count(SourceAccess.OnlyOpen, hidden));
        }

        Assert.Equal((1, 1), (await Count(SourceAccess.OnlyOpen, "plain"), await Count(SourceAccess.OnlyOpen, "schlichte")));
        Assert.Equal((1, 1), (await Count(WithBook, "geheime"), await Count(WithBook, "plain")));
    }

    [Fact]
    public async Task ListsByPackAndImageAcrossTheLayers()
    {
        var (repository, _) = await CreateAsync();
        var (srdImage, bookImage) = (Image(), Image());
        var entry = Layered("dnd-2024:spell:a", SrdLayer(image: srdImage), Layer(image: bookImage));
        await repository.SaveAsync([entry, Entry("dnd-2024:spell:b")], Token);

        Assert.Equal(entry.Id, Assert.Single(await repository.ListByPackAsync(entry.Layers[0].PackId, Token)).Id);
        Assert.Equal(2, (await repository.ListByPackAsync(entry.Layers[1].PackId, Token)).Count);
        Assert.Equal(entry.Id, Assert.Single(await repository.ListByImageAsync(srdImage.ImageId, Token)).Id);
        Assert.Equal(entry.Id, Assert.Single(await repository.ListByImageAsync(bookImage.ImageId, Token)).Id);
    }

    [Fact]
    public async Task ListsTheEntriesWithARemovedOrRetiredLayerAlsoFromAnOldServer()
    {
        var (repository, database) = await CreateAsync();
        await repository.SaveAsync([Entry("dnd-2024:spell:old", removedAt: WorldFactory.CreatedAt)], Token);
        await RemoveLayersAsync(database);
        await repository.SaveAsync(
            [
                Layered("dnd-2024:spell:removed-layer", SrdLayer(), Layer(removedAt: WorldFactory.CreatedAt)),
                Layered("dnd-2024:spell:retired", Layer() with { RetiredAt = WorldFactory.CreatedAt }),
                Layered("dnd-2024:spell:live", SrdLayer(), Layer()),
            ],
            Token);

        var entries = await repository.ListWithRemovedLayersAsync(Token);

        Assert.Equal(
            ["dnd-2024:spell:old", "dnd-2024:spell:removed-layer", "dnd-2024:spell:retired"],
            entries.Select(entry => entry.Id.Value).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task ListsEveryEntryOfASystemAlsoRemovedOnes()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry("dnd-2024:spell:ember-dart"),
                Entry("dnd-2024:spell:old-spell", removedAt: WorldFactory.CreatedAt),
                Entry("mausritter:item:twig-spear", pack: "mausritter-sample"),
            ],
            Token);

        var entries = await repository.ListBySystemAsync(Dnd, Token);

        Assert.Equal(
            ["dnd-2024:spell:ember-dart", "dnd-2024:spell:old-spell"],
            entries.Select(entry => entry.Id.Value).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task ListsADocumentAnOldServerWroteByPackAndImage()
    {
        var (repository, database) = await CreateAsync();
        var image = Image();
        var entry = Entry("dnd-2024:spell:a", image: image);
        await repository.SaveAsync(
            [entry, Entry("dnd-2024:spell:b", pack: "other-pack", image: Image())], Token);
        await RemoveLayersAsync(database);

        Assert.Equal(entry.Id, Assert.Single(await repository.ListByPackAsync(entry.MainLayer.PackId, Token)).Id);
        Assert.Equal(entry.Id, Assert.Single(await repository.ListByImageAsync(image.ImageId, Token)).Id);
    }

    [Fact]
    public async Task SavingAgainReplacesTheEntry()
    {
        var (repository, database) = await CreateAsync();
        await repository.SaveAsync([Entry()], Token);

        await repository.SaveAsync([Entry(removedAt: WorldFactory.CreatedAt)], Token);

        var entries = database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);
        Assert.Equal(1, await entries.CountDocumentsAsync(_ => true, cancellationToken: Token));
        Assert.True(Assert.Single(await repository.ListByPackAsync(ContentPackId.From("dnd-2024-sample"), Token)).IsRemoved);
    }

    [Fact]
    public async Task CreatesTheSearchIndexes()
    {
        var (_, database) = await CreateAsync();

        var indexes = await (await database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName)
            .Indexes.ListAsync(Token)).ToListAsync(Token);

        Assert.Superset(
            new HashSet<string> { "system_type", "pack", "image", "layer_pack", "layer_image" },
            indexes.Select(index => index["name"].AsString).ToHashSet());
    }

    [Fact]
    public async Task StoresAndLoadsAContentPack()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoContentPackRepository(database, new ContentPackCache());
        var cover = ImageId.New();
        var pack = new ContentPack(
            ContentPackId.From("dnd-2024-sample"),
            Dnd,
            "1.0.0",
            "en",
            ["en", "de"],
            [
                new ContentSource(Book, SourceKind.Book, Text("Sample Handbook", "Beispiel-Handbuch"), "proprietary", null, Cover: cover),
                new ContentSource(Srd, SourceKind.Srd, Text("Rules"), "CC-BY-4.0", null),
            ],
            "hash",
            5,
            WorldFactory.CreatedAt,
            [new FacetDefinition("spell", "level", Text("Level", "Grad"), [new FacetValueLabel("0", Text("Cantrip", "Zaubertrick"))])],
            PackOrigin.Plugin,
            WorldFactory.CreatedAt - Duration.FromDays(1),
            values: [new ValueLabel("lantern.charges", Text("Charges", "Ladungen"))]);

        await repository.SaveAsync(pack, Token);
        await repository.SaveAsync(pack, Token);
        var loaded = await repository.FindByIdAsync(pack.Id, Token);
        Assert.Equal(pack.Id, Assert.Single(await repository.ListAsync(Token)).Id);

        Assert.NotNull(loaded);
        Assert.Equal((pack.Version, pack.ContentHash, pack.EntryCount), (loaded.Version, loaded.ContentHash, loaded.EntryCount));
        Assert.Equal((pack.Origin, pack.FirstImportedAt), (loaded.Origin, loaded.FirstImportedAt));
        Assert.Equal(new ImageId?[] { cover, null }, loaded.Sources.Select(source => source.Cover));
        Assert.Equal(SourceKind.Book, loaded.Sources[0].Kind);
        var value = Assert.Single(loaded.Values);
        Assert.Equal(("lantern.charges", "Ladungen"), (value.Key, value.Label.Texts["de"]));
        var facet = Assert.Single(loaded.Facets);
        Assert.Equal(("spell", "level", "Zaubertrick"), (facet.Type, facet.Key, Assert.Single(facet.Values).Label.Texts["de"]));
        Assert.Equal(1, await database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName)
            .CountDocumentsAsync(_ => true, cancellationToken: Token));
    }

    [Fact]
    public async Task TheNamesOfClosedBooksStayInTheDatabase()
    {
        var traffic = new CollectionTraffic(CompendiumEntryDocument.CollectionName);
        var settings = MongoClientSettings.FromConnectionString(await MongoServer.StartAsync());
        settings.ClusterConfigurator = traffic.Subscribe;
        using var client = new MongoClient(settings);
        var database = client.GetDatabase(mongo.NewDatabase().DatabaseNamespace.DatabaseName);
        var repository = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var longName = Text(string.Join(' ', Enumerable.Repeat("Ember", 200)));
        await repository.SaveAsync(
            [Layered("dnd-2024:spell:ember-dart", SrdLayer(), Layer(hash: "book") with { Name = longName })], Token);

        var open = await traffic.MeasureAsync(() => repository.ListNamesAsync(Dnd, WithBook, Token));
        var closed = await traffic.MeasureAsync(() => repository.ListNamesAsync(Dnd, SourceAccess.OnlyOpen, Token));

        Assert.True(open > 1000);
        Assert.InRange(closed, 1, 1000);
    }

    [Fact]
    public async Task AKeptEntryIsReadAgainOnceAnotherServerChangedIt()
    {
        var database = mongo.NewDatabase();
        var here = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var elsewhere = new MongoCompendiumRepository(database, new CompendiumEntryCache());
        var layer = Layer(hash: "one", facets: [new EntryFacet("level", "0")]);
        CompendiumEntry[] states =
        [
            Layered("dnd-2024:spell:ember-dart", layer),
            Layered("dnd-2024:spell:ember-dart", layer with { ContentHash = "two", Name = Text("Ember Bolt") }),
            Layered("dnd-2024:spell:ember-dart", layer with { Facets = [new EntryFacet("level", "1")] }),
            Layered("dnd-2024:spell:ember-dart", layer with { RemovedAt = WorldFactory.CreatedAt }),
            Layered("dnd-2024:spell:ember-dart", layer with { RetiredAt = WorldFactory.CreatedAt }),
            Layered("dnd-2024:spell:ember-dart", layer with { FirstImportedAt = layer.FirstImportedAt + Duration.FromDays(1) }),
            Layered("dnd-2024:spell:ember-dart", layer with { Origin = PackOrigin.Plugin }),
            Layered("dnd-2024:spell:ember-dart", layer, SrdLayer()),
            Layered("dnd-2024:spell:ember-dart", layer),
        ];
        var other = Entry("dnd-2024:spell:fog-step");
        await elsewhere.SaveAsync([other], Token);
        var kept = Assert.Single(await here.FindByIdsAsync([other.Id], Token));

        foreach (var state in states)
        {
            await elsewhere.SaveAsync([state], Token);

            var found = (await here.FindByIdsAsync([state.Id, other.Id, state.Id], Token)).ToDictionary(entry => entry.Id);

            Assert.Equal(2, found.Count);
            Assert.Same(kept, found[other.Id]);
            Assert.Equivalent(state.Layers, found[state.Id].Layers, strict: true);
            Assert.Same(found[state.Id], Assert.Single(await here.FindByIdsAsync([state.Id], Token)));
        }

        await elsewhere.DeleteAsync(states[0].Id, Token);
        Assert.Equal(other.Id, Assert.Single(await here.FindByIdsAsync([states[0].Id, other.Id], Token)).Id);
    }

    [Fact]
    public async Task AKeptPackIsReadAgainOnceAnotherServerChangedIt()
    {
        var database = mongo.NewDatabase();
        var here = new MongoContentPackRepository(database, new ContentPackCache());
        var elsewhere = new MongoContentPackRepository(database, new ContentPackCache());
        var later = WorldFactory.CreatedAt + Duration.FromDays(1);
        var pack = ContentPackFactory.Pack("1.0.0", origin: PackOrigin.Plugin);
        var own = ContentPackFactory.Pack("1.0.0");
        ContentPack[] states =
        [
            pack,
            pack.WithoutContentHash(),
            pack.WithImportedAt(later),
            pack.ReleaseFromPlugin(later),
            own,
            own.Retire(later),
            own.Retire(later).CleanUp(later),
            own.Retire(later).Restore(later),
        ];

        foreach (var state in states)
        {
            await elsewhere.SaveAsync(state, Token);

            var found = Assert.Single(await here.ListAsync(Token));

            Assert.Equivalent(state, found, strict: true);
            Assert.Same(found, Assert.Single(await here.ListAsync(Token)));
        }

        await elsewhere.DeleteAsync(pack.Id, Token);
        Assert.Empty(await here.ListAsync(Token));
    }

    private static SourceKind KindOf(string source) => source == Srd ? SourceKind.Srd : SourceKind.Book;

    private static EntrySource Source(string source) => new(source, KindOf(source), null);

    private static Task RemoveLayersAsync(IMongoDatabase database) =>
        database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName).UpdateManyAsync(
            _ => true,
            Builders<CompendiumEntryDocument>.Update.Unset(stored => stored.Layers).Unset(stored => stored.SearchViews),
            cancellationToken: Token);

    private async Task<(ICompendiumRepository Repository, IMongoDatabase Database)> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new CompendiumEntryIndexes().CreateAsync(database, Token);
        return (new MongoCompendiumRepository(database, new CompendiumEntryCache()), database);
    }
}
