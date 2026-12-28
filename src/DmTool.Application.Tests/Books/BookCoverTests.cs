using DmTool.Application.Abstractions.Images;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Books.Queries.ListBooks;
using DmTool.Application.Books.Queries.ListReadableBooks;
using DmTool.Application.Images;
using DmTool.Application.Images.Queries.GetImage;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Books;

public sealed class BookCoverTests
{
    private const string Handbook = "dnd-2024:sample-book";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly ImageId _cover = ImageId.New();
    private readonly ImageId _later = ImageId.New();

    [Fact]
    public async Task TheFirstPackThatHasACoverNamesIt()
    {
        Administrate();
        await SaveAsync("first", day: 0, Source(cover: null));
        await SaveAsync("second", day: 1, Source(cover: _cover));
        await SaveAsync("third", day: 2, Source(cover: _later));
        await SectionAsync("first");

        Assert.Equal(_cover.Value, Assert.Single(await ListBooks()).CoverImageId);
        Assert.Equal(_cover.Value, Assert.Single(await Readable(campaign: null)).CoverImageId);
    }

    [Fact]
    public async Task ABookWithoutAnyCoverNamesNone()
    {
        Administrate();
        await SaveAsync("first", day: 0, Source(cover: null));
        await SectionAsync("first");

        Assert.Null(Assert.Single(await ListBooks()).CoverImageId);
        Assert.Null(Assert.Single(await Readable(campaign: null)).CoverImageId);
    }

    [Fact]
    public async Task TheCoverOfARetiredPackIsNeitherNamedNorServed()
    {
        Administrate();
        await SaveAsync("first", day: 0, Source(cover: _cover), isRetired: true);
        await SaveAsync("second", day: 1, Source(cover: null));

        Assert.Null(Assert.Single(await ListBooks()).CoverImageId);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Serve(_cover));
    }

    [Fact]
    public async Task ABookHasTextWhileItHasASectionThatIsNotRetired()
    {
        Administrate();
        await SaveAsync("first", day: 0, Source(cover: null));
        Assert.False(Assert.Single(await ListBooks()).HasText);

        await SectionAsync("first");
        Assert.True(Assert.Single(await ListBooks()).HasText);

        await _context.BookContent.SetRetiredAsync(ContentPackId.From("first"), WorldFactory.CreatedAt, Token);
        Assert.False(Assert.Single(await ListBooks()).HasText);
    }

    [Fact]
    public async Task TheCoverOfAKindThatTheReaderHasNotUnlockedIsNotNamed()
    {
        await SaveAsync("open", day: 0, Source(cover: null, SourceKind.Srd));
        await SaveAsync("closed", day: 1, Source(cover: _cover));
        await SectionAsync("open", SourceKind.Srd);

        Assert.Null(Assert.Single(await Readable((await CampaignAsync(isUnlocked: false)).Id)).CoverImageId);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ALicenseWithoutAnUnlockShowsNoCover(bool isInCampaign)
    {
        await SaveAsync("first", day: 0, Source(cover: _cover));
        var campaign = await CampaignAsync(isUnlocked: false);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Serve(_cover, isInCampaign ? campaign.Id : null));
    }

    [Fact]
    public async Task AMemberSeesTheCoverOfAnUnlockedBookInTheCampaignOnly()
    {
        await SaveAsync("first", day: 0, Source(cover: _cover));
        var campaign = await CampaignAsync(isUnlocked: true);

        Assert.True((await Serve(_cover, campaign.Id)).NeedsLicense);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Serve(_cover));
    }

    [Fact]
    public async Task AnAdministratorSeesACoverWithoutACampaign()
    {
        Administrate();
        await SaveAsync("first", day: 0, Source(cover: _cover));

        Assert.True((await Serve(_cover)).NeedsLicense);
    }

    [Theory]
    [InlineData(SourceKind.Srd, true)]
    [InlineData(SourceKind.Book, false)]
    public async Task ACoverThatIsAlsoAnEntryImageIsServedWhenOneOfThemIsOpen(SourceKind entryKind, bool isServed)
    {
        await SaveAsync("first", day: 0, Source(cover: _cover));
        var entry = CompendiumEntryFactory.Entry(
            sources: [new EntrySource("sample-source", entryKind, 1)], image: new EntryImage(_cover, null, null));
        await _context.Compendium.SaveAsync([entry], Token);

        if (isServed)
        {
            Assert.False((await Serve(_cover)).NeedsLicense);
        }
        else
        {
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => Serve(_cover));
        }
    }

    [Fact]
    public async Task EveryoneSeesTheCoverOfAnOpenSource()
    {
        await SaveAsync("open", day: 0, Source(cover: _cover, SourceKind.Srd));

        Assert.False((await Serve(_cover)).NeedsLicense);
    }

    private static ContentSource Source(ImageId? cover, SourceKind kind = SourceKind.Book) =>
        new("sample-book", kind, CompendiumEntryFactory.Text("Sample Handbook"), "proprietary", null, Cover: cover);

    private Task SaveAsync(string pack, int day, ContentSource source, bool isRetired = false)
    {
        var saved = new ContentPack(
            ContentPackId.From(pack), RuleSystemCatalog.DnD2024, "1.0.0", "en", ["en"], [source], "hash", 0,
            WorldFactory.CreatedAt + Duration.FromDays(day));
        return _context.ContentPacks.SaveAsync(isRetired ? saved.Retire(WorldFactory.CreatedAt) : saved, Token);
    }

    private Task SectionAsync(string pack, SourceKind kind = SourceKind.Book) =>
        _context.BookContent.SaveAsync([BookSectionFactory.Section(kind: kind, pack: pack)], Token);

    private void Administrate() => _context.CurrentUser.IsAdministrator.Returns(true);

    private async Task<Campaign> CampaignAsync(bool isUnlocked)
    {
        var gameMaster = _context.SignedIn;
        var campaign = _context.Has(CampaignFactory.Start(WorldFactory.Own(gameMaster), gameMaster));
        var license = BookLicense.Assign(gameMaster, BookId.From(Handbook), UserId.New(), WorldFactory.CreatedAt);
        await _context.BookLicenses.AddAsync(license, Token);
        if (isUnlocked)
        {
            await _context.BookUnlocks.AddAsync(
                BookUnlock.Create(campaign, license.BookId, gameMaster, [license], WorldFactory.CreatedAt), Token);
        }

        return campaign;
    }

    private async Task<IReadOnlyList<BookResponse>> ListBooks() =>
        await new ListBooksQueryHandler(
                new BookCatalog(_context.ContentPacks), _context.ContentPacks, _context.BookContent, _context.RealSourceAccess,
                _context.BookLicenses,
                _context.Users, _context.RuleSystems, _context.Policy)
            .Handle(new ListBooksQuery(IncludeText: true), Token);

    private async Task<IReadOnlyList<ReadableBookResponse>> Readable(CampaignId? campaign) =>
        await new ListReadableBooksQueryHandler(
                _context.Campaigns, _context.BookContent, new BookCatalog(_context.ContentPacks), _context.RealSourceAccess,
                _context.Policy)
            .Handle(new ListReadableBooksQuery(campaign, SystemId: campaign is null ? "dnd-2024" : null), Token);

    private Task<ImageContentResponse> Serve(ImageId id, CampaignId? campaign = null)
    {
        _context.Images.FindAsync(id, Token).Returns(new StoredImage(id, "image/png", [1], null, WorldFactory.CreatedAt));
        var handler = new GetImageQueryHandler(
            _context.Images, _context.Worlds, _context.Campaigns, _context.Characters, _context.CharacterAccess,
            _context.Compendium, _context.BookContent, new BookCatalog(_context.ContentPacks), _context.RealSourceAccess,
            _context.CurrentUser, _context.Policy);
        return handler.Handle(new GetImageQuery(id, campaign), Token).AsTask();
    }
}
