using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;
using static DmTool.Testing.BookSectionFactory;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoBookContentRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly RuleSystemId Dnd = RuleSystemId.From("dnd-2024");

    private static readonly SourceAccess WithBook = new(new HashSet<BookId> { BookId.Of(Dnd, Book) });

    private readonly IMongoDatabase _database = mongo.NewDatabase();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresLoadsAndDeletesASection()
    {
        var repository = await CreateAsync();
        var image = new BookSectionImage("map.png", ImageId.New());
        var section = Section(images: [image], position: 3);

        await repository.SaveAsync([section], Token);
        await repository.SaveAsync([section], Token);
        var loaded = await repository.FindAsync(section.Id, WithBook, Token);

        Assert.NotNull(loaded);
        Assert.Equal(section.Text.Texts, loaded.Text.Texts);
        Assert.Equal(section.ChapterTitle.Texts, loaded.ChapterTitle.Texts);
        Assert.Equal((section.Position, section.Page, section.PackId, section.Kind), (loaded.Position, loaded.Page, loaded.PackId, loaded.Kind));
        Assert.Equal(image, Assert.Single(loaded.Images));
        Assert.Equal(section.Id, Assert.Single(await repository.ListByImageAsync(image.ImageId, Token)).Id);
        Assert.Equal(
            new BookSectionVersion(section.Id, section.ContentHash),
            Assert.Single(await repository.ListVersionsAsync(section.PackId, Token)));
        Assert.Empty(await repository.ListVersionsAsync(ContentPackId.From("other-pack"), Token));
        Assert.Null(await repository.FindAsync(section.Id, SourceAccess.OnlyOpen, Token));

        await repository.DeleteAsync(section.PackId, [section.Id], Token);
        Assert.Null(await repository.FindAsync(section.Id, WithBook, Token));
    }

    [Fact]
    public async Task TheOutlineHoldsOnlyOpenSectionsOfTheSystemInReadingOrder()
    {
        var repository = await SeedAsync();

        var locked = await repository.ListOutlineAsync(Dnd, SourceAccess.OnlyOpen, Token);
        var open = await repository.ListOutlineAsync(Dnd, WithBook, Token);

        Assert.Equal(["rules"], locked.Select(section => section.Id.Section));
        Assert.Equal(["first", "second", "rules"], open.Select(section => section.Id.Section));
    }

    [Fact]
    public async Task SearchesThePlainTextOfTheLanguageInOpenBooks()
    {
        var repository = await SeedAsync();

        async Task<string[]> Search(string text, string locale = "en", SourceAccess? access = null, string? book = null) =>
            [
                .. (await repository.SearchAsync(
                        new BookContentSearch(Dnd, access ?? WithBook, book is null ? null : BookId.From(book), text, locale, 0, 10), Token))
                    .Sections.Select(section => section.Id.Section),
            ];

        Assert.Equal(["first", "rules"], await Search("LANTERN"));
        Assert.Equal(["rules"], await Search("lantern", access: SourceAccess.OnlyOpen));
        Assert.Equal(["first"], await Search("lantern", book: "dnd-2024:sample-book"));
        Assert.Equal(["first"], await Search("laterne", "de"));
        Assert.Equal(["rules"], await Search("lantern", "de"));
        Assert.Equal(["first", "rules"], await Search("lantern", "fr"));
        Assert.Empty(await Search("dnd-2024:spell"));
        Assert.Empty(await Search("la.tern"));
    }

    [Fact]
    public async Task EveryBookIsReadFromOnePackOnly()
    {
        var repository = await SeedTwoPacksAsync();

        var outline = await repository.ListOutlineAsync(Dnd, WithBook, Token);
        Assert.Equal(["shared", "only-first", "last", "rules"], outline.Select(section => section.Id.Section));
        Assert.Equal("Plugin rules", outline[^1].Title.Texts["en"]);
        Assert.Equal(
            ["first-pack", "first-pack", "first-pack", "dnd-2024-srd"], outline.Select(section => section.PackId.Value));

        Assert.Equal("first-pack", (await FindAsync("dnd-2024:sample-book:magic:shared"))!.PackId.Value);
        Assert.Equal("dnd-2024-srd", (await FindAsync("dnd-2024:srd:basics:rules"))!.PackId.Value);
        Assert.Null(await FindAsync("dnd-2024:sample-book:magic:only-second"));

        Task<BookSection?> FindAsync(string id) => repository.FindAsync(BookSectionId.From(id), WithBook, Token);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("dnd-2024:sample-book")]
    public async Task SearchCountsAndPagesOnlyTheShownPack(string? book)
    {
        var repository = await SeedTwoPacksAsync();

        Assert.Empty((await SearchAsync("hidden", 0, 10)).Sections);
        var first = await SearchAsync("lantern", 0, 2);
        var second = await SearchAsync("lantern", 2, 2);

        Assert.Equal((3, 3), (first.TotalCount, second.TotalCount));
        Assert.Equal(["shared", "only-first"], first.Sections.Select(section => section.Id.Section));
        Assert.Equal(["last"], second.Sections.Select(section => section.Id.Section));
        Assert.All(first.Sections.Concat(second.Sections), section => Assert.Equal("first-pack", section.PackId.Value));

        Task<BookContentPage> SearchAsync(string text, int skip, int take) => repository.SearchAsync(
            new BookContentSearch(Dnd, WithBook, book is null ? null : BookId.From(book), text, "en", skip, take), Token);
    }

    [Fact]
    public async Task ABookOpenInOnlyOnePackIsReadFromThatPack()
    {
        var repository = await CreateAsync();
        await repository.SaveAsync(
            [
                Section(pack: "a-closed", text: Text("A closed lantern.")),
                Section(kind: SourceKind.Srd, pack: "b-open", text: Text("An open lantern.")),
            ],
            Token);

        Assert.Equal(SourceKind.Srd, Assert.Single(await repository.ListOutlineAsync(Dnd, SourceAccess.OnlyOpen, Token)).Kind);
        var hits = await repository.SearchAsync(
            new BookContentSearch(Dnd, SourceAccess.OnlyOpen, null, "lantern", "en", 0, 10), Token);
        Assert.Equal("b-open", Assert.Single(hits.Sections).PackId.Value);
    }

    [Fact]
    public async Task SavingAndDeletingTouchOnlyTheLayerOfThePack()
    {
        var repository = await CreateAsync();
        var image = new BookSectionImage("map.png", ImageId.New());
        var first = Section(pack: "first-pack", images: [image], hash: "first");
        var second = Section(pack: "second-pack", kind: SourceKind.Srd, images: [image], hash: "second");
        await repository.SaveAsync([first], Token);
        await repository.SaveAsync([second], Token);
        await repository.SaveAsync([Section(pack: "second-pack", kind: SourceKind.Srd, images: [image], hash: "changed")], Token);

        Assert.Equal("first", Assert.Single(await repository.ListVersionsAsync(first.PackId, Token)).ContentHash);
        Assert.Equal("changed", Assert.Single(await repository.ListVersionsAsync(second.PackId, Token)).ContentHash);
        Assert.Equal(
            [SourceKind.Srd, SourceKind.Book],
            (await repository.ListByImageAsync(image.ImageId, Token)).Select(section => section.Kind).Order());

        await repository.DeleteAsync(first.PackId, [first.Id], Token);

        Assert.Empty(await repository.ListVersionsAsync(first.PackId, Token));
        Assert.Equal("second-pack", (await repository.FindAsync(first.Id, WithBook, Token))!.PackId.Value);
        var document = Assert.Single(await Documents().Find(_ => true).ToListAsync(Token));
        Assert.Equal(("second-pack", "changed"), (document.PackId, document.ContentHash));

        await repository.DeleteAsync(second.PackId, [first.Id], Token);
        Assert.Empty(await Documents().Find(_ => true).ToListAsync(Token));
    }

    [Fact]
    public async Task ADocumentWithoutLayersReadsAsOneLayerOfItsPack()
    {
        var repository = await CreateAsync();
        var image = new BookSectionImage("map.png", ImageId.New());
        var section = Section(images: [image], text: Text("The lantern."));
        await repository.SaveAsync([section], Token);
        await Documents().UpdateManyAsync(
            _ => true, Builders<BookSectionDocument>.Update.Unset(document => document.Layers), cancellationToken: Token);

        Assert.Equal(section.Id, Assert.Single(await repository.ListOutlineAsync(Dnd, WithBook, Token)).Id);
        Assert.Empty(await repository.ListOutlineAsync(Dnd, SourceAccess.OnlyOpen, Token));
        Assert.Equal(section.PackId, (await repository.FindAsync(section.Id, WithBook, Token))!.PackId);
        Assert.Equal(section.Id, Assert.Single(await repository.ListByImageAsync(image.ImageId, Token)).Id);
        Assert.Equal(section.ContentHash, Assert.Single(await repository.ListVersionsAsync(section.PackId, Token)).ContentHash);
        var hits = await repository.SearchAsync(new BookContentSearch(Dnd, WithBook, null, "lantern", "en", 0, 10), Token);
        Assert.Equal((1, section.Id), (hits.TotalCount, Assert.Single(hits.Sections).Id));

        await repository.SaveAsync([Section(pack: "second-pack")], Token);
        Assert.Equal(
            [section.PackId.Value, "second-pack"],
            Assert.Single(await Documents().Find(_ => true).ToListAsync(Token)).Layers!.Select(layer => layer.PackId));
    }

    [Fact]
    public async Task ARetiredPackLeavesTheBookToTheOtherPackUntilItIsRestored()
    {
        var repository = await CreateAsync();
        var packs = new MongoContentPackRepository(_database, new ContentPackCache());
        await packs.SaveAsync(ContentPackFactory.Pack("1.0.0", "first-pack"), Token);
        await packs.SaveAsync(
            ContentPackFactory.Pack("1.0.0", "second-pack", WorldFactory.CreatedAt + Duration.FromDays(1)), Token);
        var image = new BookSectionImage("map.png", ImageId.New());
        var secondImage = new BookSectionImage("other.png", ImageId.New());
        var first = ContentPackId.From("first-pack");
        await repository.SaveAsync(
            [
                Section(pack: "first-pack", images: [image], text: Text("The first lantern.")),
                Section("dnd-2024:sample-book:magic:only-first", pack: "first-pack", position: 1, text: Text("A lone lantern.")),
                Section("dnd-2024:srd:basics:rules", SourceKind.Srd, pack: "first-pack", text: Text("An open lantern.")),
            ],
            Token);
        await repository.SaveAsync([Section(pack: "second-pack", images: [secondImage], text: Text("The second lantern."))], Token);
        Assert.Equal(
            ["dnd-2024:sample-book:magic:only-first", "dnd-2024:srd:basics:rules"],
            (await repository.ListDependingOnAsync(first, Token)).Select(id => id.Value).Order(StringComparer.Ordinal));

        await repository.SetRetiredAsync(first, WorldFactory.CreatedAt, Token);
        await repository.SetRetiredAsync(first, WorldFactory.CreatedAt + Duration.FromDays(1), Token);

        Assert.Equal(["second-pack"], (await OutlineAsync()).Select(section => section.PackId));
        Assert.Empty(await repository.ListOutlineAsync(Dnd, SourceAccess.OnlyOpen, Token));
        Assert.Null(await repository.FindAsync(BookSectionId.From("dnd-2024:sample-book:magic:only-first"), WithBook, Token));
        var hits = await repository.SearchAsync(new BookContentSearch(Dnd, WithBook, null, "lantern", "en", 0, 10), Token);
        Assert.Equal((1, "second-pack"), (hits.TotalCount, Assert.Single(hits.Sections).PackId.Value));
        Assert.Empty(await repository.ListByImageAsync(image.ImageId, Token));
        Assert.Single(await repository.ListByImageAsync(secondImage.ImageId, Token));
        Assert.All(await repository.ListVersionsAsync(first, Token), section => Assert.True(section.IsRetired));
        var documents = await Documents().Find(_ => true).ToListAsync(Token);
        Assert.Equal(3, documents.Count);
        Assert.Equal(
            WorldFactory.CreatedAt,
            documents.SelectMany(document => document.Layers!).First(layer => layer.PackId == "first-pack").RetiredAt);
        Assert.Equal("second-pack", documents.Single(document => document.Id.EndsWith(":casting", StringComparison.Ordinal)).PackId);

        await repository.SetRetiredAsync(first, retiredAt: null, Token);

        Assert.Equal(3, (await OutlineAsync()).Count);
        Assert.Equal("first-pack", (await repository.FindAsync(Section().Id, WithBook, Token))!.PackId.Value);
        Assert.All(await repository.ListVersionsAsync(first, Token), section => Assert.False(section.IsRetired));

        async Task<IReadOnlyList<(string PackId, BookSectionId Id)>> OutlineAsync()
        {
            var outline = await repository.ListOutlineAsync(Dnd, WithBook, Token);
            var sections = new List<(string, BookSectionId)>();
            foreach (var section in outline)
            {
                sections.Add(((await repository.FindAsync(section.Id, WithBook, Token))!.PackId.Value, section.Id));
            }

            return sections;
        }
    }

    [Fact]
    public async Task ListsTheBooksThatHaveASectionThatIsNotRetired()
    {
        var repository = await CreateAsync();
        await repository.SaveAsync(
            [
                Section("dnd-2024:legacy-book:magic:old", pack: "old-pack"),
                Section("dnd-2024:retired-book:magic:gone", pack: "retired-pack"),
                Section("dnd-2024:shared-book:magic:gone", pack: "retired-pack"),
                Section("dnd-2024:shared-book:magic:kept", pack: "live-pack"),
                Section("mausritter:sample-book:magic:kept", pack: "live-pack"),
            ],
            Token);
        await _database.GetCollection<BsonDocument>(BookSectionDocument.CollectionName).UpdateOneAsync(
            new BsonDocument("source", "legacy-book"),
            new BsonDocument("$unset", new BsonDocument("layers", string.Empty)),
            cancellationToken: Token);
        await repository.SetRetiredAsync(ContentPackId.From("retired-pack"), WorldFactory.CreatedAt, Token);

        Assert.Equal(
            ["dnd-2024:legacy-book", "dnd-2024:shared-book", "mausritter:sample-book"],
            (await repository.ListWithTextAsync(Token)).Select(book => book.Value).Order(StringComparer.Ordinal));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ADocumentWithoutTheNewFieldsReadsAsLiveAndCanBeRetired(bool withoutLayers)
    {
        var repository = await CreateAsync();
        var section = Section(kind: SourceKind.Srd, text: Text("The lantern."));
        await repository.SaveAsync([section], Token);
        await _database.GetCollection<BsonDocument>(BookSectionDocument.CollectionName).UpdateManyAsync(
            new BsonDocument(),
            new BsonDocument("$unset", new BsonDocument(withoutLayers ? "layers" : "layers.$[].retiredAt", string.Empty)),
            cancellationToken: Token);

        Assert.Single(await repository.ListOutlineAsync(Dnd, SourceAccess.OnlyOpen, Token));
        Assert.NotNull(await repository.FindAsync(section.Id, SourceAccess.OnlyOpen, Token));
        Assert.Equal(
            1,
            (await repository.SearchAsync(new BookContentSearch(Dnd, SourceAccess.OnlyOpen, null, "lantern", "en", 0, 10), Token))
                .TotalCount);
        Assert.False(Assert.Single(await repository.ListVersionsAsync(section.PackId, Token)).IsRetired);
        Assert.Equal(section.Id, Assert.Single(await repository.ListDependingOnAsync(section.PackId, Token)));

        await repository.SetRetiredAsync(section.PackId, WorldFactory.CreatedAt, Token);

        Assert.Empty(await repository.ListOutlineAsync(Dnd, SourceAccess.OnlyOpen, Token));
        Assert.NotNull(Assert.Single((await Documents().Find(_ => true).ToListAsync(Token)).Single().Layers!).RetiredAt);
    }

    private async Task<IBookContentRepository> SeedTwoPacksAsync()
    {
        var repository = await CreateAsync();
        var packs = new MongoContentPackRepository(_database, new ContentPackCache());
        await packs.SaveAsync(ContentPackFactory.Pack("1.0.0", "first-pack"), Token);
        await packs.SaveAsync(
            ContentPackFactory.Pack("1.0.0", "a-second-pack", WorldFactory.CreatedAt + Duration.FromDays(1)), Token);
        await packs.SaveAsync(
            new ContentPack(
                ContentPackId.From("dnd-2024-srd"),
                Dnd,
                "1.0.0",
                "en",
                ["en"],
                [new ContentSource("srd", SourceKind.Srd, Text("SRD"), "CC-BY-4.0", null)],
                "hash",
                0,
                WorldFactory.CreatedAt + Duration.FromDays(2),
                origin: PackOrigin.Plugin),
            Token);
        await repository.SaveAsync(
            [
                Section("dnd-2024:sample-book:magic:shared", pack: "a-second-pack", position: 9, text: Text("A hidden lantern.")),
                Section("dnd-2024:sample-book:magic:only-second", pack: "a-second-pack", position: 1, text: Text("A hidden lantern.")),
                Section("dnd-2024:srd:basics:rules", SourceKind.Srd, pack: "first-pack", title: Text("Pack rules")),
            ],
            Token);
        await repository.SaveAsync(
            [
                Section("dnd-2024:sample-book:magic:last", pack: "first-pack", position: 2, text: Text("The last lantern.")),
                Section("dnd-2024:sample-book:magic:shared", pack: "first-pack", position: 0, text: Text("A lantern.")),
                Section("dnd-2024:sample-book:magic:only-first", pack: "first-pack", position: 1, text: Text("One more lantern.")),
                Section("dnd-2024:srd:basics:rules", SourceKind.Srd, pack: "dnd-2024-srd", title: Text("Plugin rules")),
            ],
            Token);
        return repository;
    }

    private IMongoCollection<BookSectionDocument> Documents() =>
        _database.GetCollection<BookSectionDocument>(BookSectionDocument.CollectionName);

    private async Task<IBookContentRepository> SeedAsync()
    {
        var repository = await CreateAsync();
        await repository.SaveAsync(
            [
                Section("dnd-2024:sample-book:magic:second", position: 1),
                Section(
                    "dnd-2024:sample-book:magic:first",
                    text: Text("The **lantern** of [Ember Dart](entry:dnd-2024:spell:ember-dart).", "Die Laterne.")),
                Section("dnd-2024:second-book:magic:other", text: Text("Another lantern.")),
                Section(
                    "dnd-2024:srd:basics:rules", SourceKind.Srd, text: Text("An open lantern."), untranslated: ["de"]),
                Section("mausritter:srd:basics:other-system", SourceKind.Srd, text: Text("A mouse lantern.")),
            ],
            Token);
        return repository;
    }

    private async Task<IBookContentRepository> CreateAsync()
    {
        await new BookSectionIndexes().CreateAsync(_database, Token);
        return new MongoBookContentRepository(_database);
    }
}
