using System.Text.Json.Nodes;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Books.Queries.GetBookSection;
using DmTool.Application.Books.Queries.ListReadableBooks;
using DmTool.Application.Books.Queries.SearchBooks;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Application.Tests.Books;

public sealed class BookContentQueryTests : IAsyncLifetime
{
    private const string SampleBook = "dnd-2024:sample-book";
    private const string SampleSrd = "dnd-2024:sample-srd";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private Campaign _campaign = null!;

    public async ValueTask InitializeAsync()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
            .Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        _campaign = _context.Has(CampaignFactory.Start(WorldFactory.Own(_context.SignedIn), _context.SignedIn));
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task TheShelfListsOpenBooksWithTheirChapters()
    {
        Assert.Equal([(SampleSrd, false)], (await Books()).Select(book => (book.BookId, book.IsLicensed)));
        Unlock();

        var books = await Books("de");

        Assert.Equal(["Beispiel-Handbuch", "Beispiel-Referenzdokument"], books.Select(book => book.Name));
        Assert.Equal(["Magie", "Kreaturen"], books[0].Chapters.Select(chapter => chapter.Title));
        Assert.Equal(["Zauber wirken", "Schulen der Magie"], books[0].Chapters[0].Sections.Select(section => section.Title));
    }

    [Fact]
    public async Task ASectionLinksToItsNeighboursAcrossChapters()
    {
        Unlock();

        var first = await Section("magic", "casting");
        var second = await Section("magic", "schools", "de");
        var last = await Section("creatures", "deep-caves");

        Assert.Equal((null, "schools"), (first!.Previous, first.Next!.SectionId));
        Assert.Equal(("casting", "creatures", "deep-caves", "Die tiefen Höhlen"), (
            second!.Previous!.SectionId, second.Next!.ChapterId, second.Next.SectionId, second.Next.Title));
        Assert.Null(last!.Next);
        Assert.Equal("cave-toad.png", Assert.Single(last.Images).File);
    }

    [Fact]
    public async Task ALockedSectionAnswersLikeAnUnknownOne()
    {
        Assert.Null(await Section("magic", "casting"));
        Unlock();

        Assert.NotNull(await Section("magic", "casting"));
        Assert.Null(await Section("magic", "unknown"));
        Assert.Null(await Section("Not A Slug", "casting"));
    }

    [Fact]
    public async Task SearchFindsTextInOpenBooksWithAPlainSnippet()
    {
        Assert.Equal(0, (await Search("glimmerpond")).TotalCount);
        Unlock();

        var hit = Assert.Single((await Search("GLIMMERPOND")).Hits);

        Assert.Equal((SampleBook, "Sample Handbook", "creatures", "deep-caves"), (hit.BookId, hit.BookName, hit.ChapterId, hit.SectionId));
        Assert.Equal("The glimmerpond is home to the Cave Toad.", hit.Snippet);
        Assert.Equal(0, (await Search("glimmerpond", SampleSrd)).TotalCount);
        Assert.Equal(0, (await Search("g")).TotalCount);
    }

    [Fact]
    public async Task ABookOfTwoPacksIsShownOnceWithTheChaptersOfThePackImportedFirst()
    {
        await ImportSecondPackAsync();
        Unlock();

        var books = await Books();

        Assert.Equal([SampleBook, SampleSrd], books.Select(book => book.BookId));
        Assert.Equal("Sample Handbook", books[0].Name);
        Assert.Equal(
            ["casting", "schools", "deep-caves"],
            books[0].Chapters.SelectMany(chapter => chapter.Sections).Select(section => section.SectionId));

        var schools = await Section("magic", "schools");
        Assert.Equal(("casting", "deep-caves"), (schools!.Previous!.SectionId, schools.Next!.SectionId));
        Assert.Null(await Section("magic", "only-second"));
        Assert.Equal(0, (await Search("moonlit")).TotalCount);
        Assert.Equal(1, (await Search("glimmerpond")).TotalCount);
    }

    [Fact]
    public async Task OpenRulesNameTheirLicenseAndAttribution()
    {
        var srd = Assert.Single(await Books());

        Assert.Equal(("CC-BY-4.0", "Invented test content."), (srd.License, srd.Attribution));
    }

    [Fact]
    public async Task ABookIsDescribedByThePackWhoseChaptersAreShown()
    {
        await SavePluginPackWithoutChaptersAsync();

        var srd = Assert.Single(await Books());

        Assert.Equal(
            (SampleSrd, "Sample Reference Document", "Invented test content."), (srd.BookId, srd.Name, srd.Attribution));
        Assert.Equal("Sample Reference Document", Assert.Single((await Search("lantern number")).Hits).BookName);
    }

    [Fact]
    public async Task OpenRulesWithoutChaptersAreNotOnTheShelf()
    {
        await SavePluginPackWithoutChaptersAsync();

        Assert.DoesNotContain(await Books(null, "dnd-2024"), book => book.BookId == "dnd-2024:empty-srd");
    }

    [Fact]
    public async Task SearchFindsOpenRulesWithAndWithoutACampaign()
    {
        Assert.Equal(SampleSrd, Assert.Single((await Search("lantern number")).Hits).BookId);
        Assert.Equal(SampleSrd, Assert.Single((await Search("lantern number", null, "dnd-2024")).Hits).BookId);
    }

    [Fact]
    public async Task ACampaignOfAnotherSystemSeesNothing()
    {
        Unlock();
        _context.Has(CampaignFactory.With(_campaign, _campaign.Members, RuleSystemId.From("mausritter")));

        Assert.Empty(await Books());
        Assert.Null(await Section("magic", "casting"));
        Assert.Equal(0, (await Search("glimmerpond")).TotalCount);
    }

    [Fact]
    public async Task AStrangerDoesNotSeeTheCampaign()
    {
        Unlock();
        _context.SignedIn = Domain.Users.UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Books());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Section("magic", "casting"));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Search("glimmerpond"));
    }

    [Fact]
    public async Task WithoutACampaignTheRuleSystemDecidesWhatIsListed()
    {
        Unlock();
        Assert.Equal([SampleSrd], (await Books(null, "dnd-2024")).Select(book => book.BookId));
        Assert.Null(await Section(null));
        Assert.Equal(0, (await Search("glimmerpond", null, "dnd-2024")).TotalCount);

        _context.SourceAccess.ReadsEverything = true;

        Assert.Equal([SampleBook, SampleSrd], (await Books(null, "dnd-2024")).Select(book => book.BookId));
        Assert.Empty(await Books(null, "mausritter"));
        Assert.Equal("schools", (await Section(null))!.Next!.SectionId);
        Assert.Equal(1, (await Search("glimmerpond", null, "dnd-2024")).TotalCount);
    }

    [Fact]
    public async Task WithoutACampaignTheRuleSystemIsRequired()
    {
        await Assert.ThrowsAsync<InvalidInputException>(() => Books(null, null));
        await Assert.ThrowsAsync<InvalidInputException>(() => Search("glimmerpond", null, null));
        await Assert.ThrowsAsync<InvalidInputException>(() => Books(null, "Not A System"));
    }

    private async Task ImportSecondPackAsync()
    {
        _context.Clock.Advance(Duration.FromDays(1));
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        pack["manifest"]!["id"] = "a-second-pack";
        pack["manifest"]!["sources"]![1]!["name"]!["en"] = "Second Handbook";
        var sections = pack["books"]![1]!["chapters"]![0]!["sections"]!.AsArray();
        var added = sections[0]!.DeepClone();
        added["id"] = "only-second";
        added["text"]!["en"] = "A moonlit chapter.";
        sections.Insert(1, added);
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
            .Handle(new ImportContentPackCommand(pack.ToJsonString(), sample.Images), Token);
    }

    private Task SavePluginPackWithoutChaptersAsync() =>
        _context.ContentPacks.SaveAsync(
            new ContentPack(
                ContentPackId.From("dnd-2024-srd"),
                RuleSystemId.From("dnd-2024"),
                "1.0.0",
                "en",
                ["en"],
                [
                    new ContentSource("sample-srd", SourceKind.Srd, CompendiumEntryFactory.Text("Plugin rules"), "CC-BY-4.0", "By the plugin."),
                    new ContentSource("empty-srd", SourceKind.Srd, CompendiumEntryFactory.Text("Empty rules"), "CC-BY-4.0", null),
                ],
                "hash",
                0,
                WorldFactory.CreatedAt,
                origin: PackOrigin.Plugin),
            Token);

    private void Unlock() => _context.SourceAccess.UnlockedBooks.Add("sample-book");

    private BookCatalog Catalog => new(_context.ContentPacks);

    private Task<IReadOnlyList<ReadableBookResponse>> Books(string locale = "en") => Books(_campaign.Id, null, locale);

    private async Task<IReadOnlyList<ReadableBookResponse>> Books(CampaignId? campaign, string? system, string locale = "en") =>
        await new ListReadableBooksQueryHandler(
                _context.Campaigns, _context.BookContent, Catalog, _context.SourceAccess, _context.Policy)
            .Handle(new ListReadableBooksQuery(campaign, locale, system), Token);

    private Task<BookSectionResponse?> Section(string chapter, string section, string locale = "en") =>
        Section(_campaign.Id, chapter, section, locale);

    private async Task<BookSectionResponse?> Section(
        CampaignId? campaign, string chapter = "magic", string section = "casting", string locale = "en") =>
        await new GetBookSectionQueryHandler(_context.Campaigns, _context.BookContent, _context.SourceAccess, _context.Policy)
            .Handle(new GetBookSectionQuery(campaign, SampleBook, chapter, section, locale), Token);

    private Task<BookSearchPageResponse> Search(string text, string? bookId = null) =>
        Search(text, _campaign.Id, null, bookId);

    private async Task<BookSearchPageResponse> Search(string text, CampaignId? campaign, string? system, string? bookId = null) =>
        await new SearchBooksQueryHandler(
                _context.Campaigns, _context.BookContent, Catalog, _context.SourceAccess, _context.Policy)
            .Handle(new SearchBooksQuery(campaign, text, bookId, SystemId: system), Token);
}
