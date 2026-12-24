using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Books.Commands.OrderCampaignBooks;
using DmTool.Application.Books.Queries.ListCampaignBookConflicts;
using DmTool.Application.Books.Queries.ListCampaignBooks;
using DmTool.Application.Campaigns;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Queries.GetCompendiumEntries;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Books;

public sealed class CampaignBookOrderTests : IAsyncLifetime
{
    private const string First = "dnd-2024:first";
    private const string Second = "dnd-2024:second";
    private const string Third = "dnd-2024:third";
    private const string Dart = "dnd-2024:spell:ember-dart";

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private Campaign _campaign = null!;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private ICompendiumSourceAccess Access => new CompendiumSourceAccess(
        _context.Campaigns, _context.BookUnlocks, _context.BookLicenses, Catalog, _context.Policy, _context.CurrentUser);

    private BookCatalog Catalog => new(_context.ContentPacks);

    public async ValueTask InitializeAsync()
    {
        _context.SignedIn = _gameMaster;
        var campaign = CampaignFactory.Start(_context.Has(WorldFactory.Own(_gameMaster)), _gameMaster);
        _campaign = _context.Has(CampaignFactory.With(campaign, campaign.Members.With(_player, CampaignRole.Player)));
        foreach (var (book, published) in new[] { (First, null), (Second, "2024-09"), (Third, "2025-02-18") })
        {
            await InstallAsync(book, published);
        }

        await UnlockAsync(First);
        await UnlockAsync(Second);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task TheOrderShowsInTheBooksAndAnEmptyOneGoesBackToTheDate()
    {
        await LicenseAsync(Third);
        Assert.Equal([(Second, true, "2024-09"), (First, true, null), (Third, false, "2025-02-18")], await BooksAsync());

        Assert.True((await OrderAsync(First, Second)).HasBookOrder);
        Assert.Equal([First, Second, Third], (await BooksAsync()).Select(book => book.Id));

        Assert.False((await OrderAsync()).HasBookOrder);
        Assert.Equal([Second, First, Third], (await BooksAsync()).Select(book => book.Id));
    }

    [Fact]
    public async Task ABookUnlockedLaterIsPlacedByItsDate()
    {
        await OrderAsync(First, Second);

        await UnlockAsync(Third);

        Assert.Equal([Third, First, Second], (await BooksAsync()).Select(book => book.Id));
    }

    [Fact]
    public async Task OnlyWhoMayUnlockBooksOrdersThem()
    {
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await OrderAsync(First, Second));

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await OrderAsync(First, Second));
        Assert.Empty(_campaign.BookOrder);
    }

    [Fact]
    public async Task RefusesClosedUnknownAndRepeatedBooks()
    {
        await Assert.ThrowsAsync<InvalidInputException>(async () => await OrderAsync(First, Third));
        await Assert.ThrowsAsync<InvalidInputException>(async () => await OrderAsync("no book"));
        await Assert.ThrowsAsync<DomainException>(async () => await OrderAsync(First, First));
        Assert.Empty(_campaign.BookOrder);
    }

    [Fact]
    public async Task ConflictsNameTheWinnerForPlayersTooButOnlyOfOpenBooks()
    {
        Seed(("first", "1"), ("second", "2"), ("third", "3"));
        _context.Compendium.Seed(Layered("dnd-2024:spell:same", LayerOf("first", "1"), LayerOf("second", "1")));
        _context.SignedIn = _player;

        var conflict = Assert.Single(await ConflictsAsync());
        Assert.Equal((Second, "second", First, "first"), (conflict.ShownBookId, conflict.ShownBookName, conflict.ReplacedBookId, conflict.ReplacedBookName));
        Assert.Equal(new ConflictingEntryResponse(Dart, "Glutpfeil"), Assert.Single(conflict.Entries));

        _context.SignedIn = _gameMaster;
        await OrderAsync(First, Second);
        Assert.Equal(First, Assert.Single(await ConflictsAsync()).ShownBookId);

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(ConflictsAsync);
    }

    [Theory]
    [InlineData(null, "second")]
    [InlineData("first", "first")]
    [InlineData("third", "second")]
    [InlineData("unknown", "second")]
    public async Task APreferredBookIsShownOnlyWhenItIsOpen(string? preferred, string shown)
    {
        Seed(("first", "1"), ("second", "2"), ("third", "3"));
        _context.SignedIn = _player;

        var entry = Assert.Single(await new GetCompendiumEntriesQueryHandler(
                _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, Access, _context.FacetCatalog, _context.RarityCatalog)
            .Handle(new GetCompendiumEntriesQuery([Dart], CampaignId: _campaign.Id, PreferredSource: preferred), Token));

        Assert.Equal(shown, entry.TextSource);
    }

    private static EntryLayer LayerOf(string source, string data) =>
        Layer(source, [new EntrySource(source, SourceKind.Book, 1)], data: data);

    private void Seed(params (string Source, string Data)[] layers) =>
        _context.Compendium.Seed(Layered(Dart, [.. layers.Select(layer => LayerOf(layer.Source, layer.Data))]));

    private Task InstallAsync(string book, string? published)
    {
        var id = BookId.From(book);
        return _context.ContentPacks.SaveAsync(
            new ContentPack(
                ContentPackId.From(id.Source), RuleSystemCatalog.DnD2024, "1.0.0", "en", ["en"],
                [
                    new ContentSource(
                        id.Source, SourceKind.Book, Text(id.Source), "proprietary", null,
                        published is null ? null : PublicationDate.From(published)),
                ],
                "hash", 1, WorldFactory.CreatedAt),
            Token);
    }

    private async Task<BookLicense> LicenseAsync(string book)
    {
        var license = BookLicense.Assign(_gameMaster, BookId.From(book), _gameMaster, WorldFactory.CreatedAt);
        await _context.BookLicenses.AddAsync(license, Token);
        return license;
    }

    private async Task UnlockAsync(string book) =>
        await _context.BookUnlocks.AddAsync(
            BookUnlock.Create(_campaign, BookId.From(book), _gameMaster, [await LicenseAsync(book)], WorldFactory.CreatedAt), Token);

    private async Task<CampaignResponse> OrderAsync(params string[] books) =>
        await new OrderCampaignBooksCommandHandler(
                _context.Campaigns, Access, _context.Policy, _context.CampaignResponses, _context.Clock)
            .Handle(new OrderCampaignBooksCommand(_campaign.Id, books), Token);

    private async Task<IReadOnlyList<(string Id, bool IsOpen, string? Published)>> BooksAsync() =>
    [
        .. (await new ListCampaignBooksQueryHandler(
                _context.Campaigns, _context.BookLicenses, _context.BookUnlocks, Catalog, Access, _context.Policy, _context.CurrentUser)
            .Handle(new ListCampaignBooksQuery(_campaign.Id), Token))
        .Select(book => (book.BookId, book.IsOpen, book.Published)),
    ];

    private async Task<IReadOnlyList<BookConflictResponse>> ConflictsAsync() =>
        await new ListCampaignBookConflictsQueryHandler(
                _context.Campaigns, _context.Compendium, _context.CompendiumEntryLookup, Catalog, Access, _context.Policy)
            .Handle(new ListCampaignBookConflictsQuery(_campaign.Id, "de"), Token);
}
