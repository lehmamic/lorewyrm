using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Books.Queries.GetBookSection;
using DmTool.Application.Books.Queries.ListReadableBooks;
using DmTool.Application.Books.Queries.SearchBooks;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;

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
        await new ImportContentPackCommandHandler(
                _context.Compendium, _context.BookContent, _context.ContentPacks, _context.Images, _context.Clock)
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

    private void Unlock() => _context.SourceAccess.UnlockedBooks.Add("sample-book");

    private BookCatalog Catalog => new(_context.ContentPacks);

    private async Task<IReadOnlyList<ReadableBookResponse>> Books(string locale = "en") =>
        await new ListReadableBooksQueryHandler(
                _context.Campaigns, _context.BookContent, Catalog, _context.SourceAccess, _context.Policy)
            .Handle(new ListReadableBooksQuery(_campaign.Id, locale), Token);

    private async Task<BookSectionResponse?> Section(string chapter, string section, string locale = "en") =>
        await new GetBookSectionQueryHandler(_context.Campaigns, _context.BookContent, _context.SourceAccess, _context.Policy)
            .Handle(new GetBookSectionQuery(_campaign.Id, SampleBook, chapter, section, locale), Token);

    private async Task<BookSearchPageResponse> Search(string text, string? bookId = null) =>
        await new SearchBooksQueryHandler(
                _context.Campaigns, _context.BookContent, Catalog, _context.SourceAccess, _context.Policy)
            .Handle(new SearchBooksQuery(_campaign.Id, text, bookId), Token);
}
