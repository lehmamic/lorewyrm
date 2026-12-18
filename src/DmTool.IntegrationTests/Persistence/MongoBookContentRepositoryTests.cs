using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Testing;
using static DmTool.Testing.BookSectionFactory;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoBookContentRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly RuleSystemId Dnd = RuleSystemId.From("dnd-2024");

    private static readonly SourceAccess WithBook = new(new HashSet<BookId> { BookId.Of(Dnd, Book) });

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresLoadsAndDeletesASection()
    {
        var repository = await CreateAsync();
        var image = new BookSectionImage("map.png", ImageId.New());
        var section = Section(images: [image], position: 3);

        await repository.SaveAsync([section], Token);
        await repository.SaveAsync([section], Token);
        var loaded = await repository.FindAsync(section.Id, Token);

        Assert.NotNull(loaded);
        Assert.Equal(section.Text.Texts, loaded.Text.Texts);
        Assert.Equal(section.ChapterTitle.Texts, loaded.ChapterTitle.Texts);
        Assert.Equal((section.Position, section.Page, section.PackId, section.Kind), (loaded.Position, loaded.Page, loaded.PackId, loaded.Kind));
        Assert.Equal(image, Assert.Single(loaded.Images));
        Assert.Equal(section.Id, Assert.Single(await repository.ListByImageAsync(image.ImageId, Token)).Id);
        Assert.Equal(
            new BookSectionVersion(section.Id, section.PackId, section.ContentHash),
            Assert.Single(await repository.ListVersionsAsync(ContentPackId.From("other-pack"), [section.Id], Token)));

        await repository.DeleteAsync([section.Id], Token);
        Assert.Null(await repository.FindAsync(section.Id, Token));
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
        var database = mongo.NewDatabase();
        await new BookSectionIndexes().CreateAsync(database, Token);
        return new MongoBookContentRepository(database);
    }
}
