using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Books.Commands.AssignBook;
using DmTool.Application.Books.Commands.LockCampaignBook;
using DmTool.Application.Books.Commands.RevokeBook;
using DmTool.Application.Books.Commands.UnlockCampaignBook;
using DmTool.Application.Books.Queries.ListBooks;
using DmTool.Application.Books.Queries.ListCampaignBooks;
using DmTool.Application.Books.Queries.SearchBookOwners;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Books;

public sealed class BookHandlerTests : IAsyncLifetime
{
    private const string Book = "dnd-2024:sample-book";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly User _user = new UserFaker().Generate();

    public async ValueTask InitializeAsync()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        await new ImportContentPackCommandHandler(
            _context.Compendium, _context.BookContent, _context.ContentPacks, _context.Images, _context.Clock)
            .Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        _context.Users.FindByIdAsync(_user.Id, Arg.Any<CancellationToken>()).Returns(_user);
        _context.Users.SearchAsync(Arg.Any<string?>(), Arg.Any<int>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(new UserPage([_user], 3));
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task OnlyAdministratorsReachTheLicenses()
    {
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await ListBooks());
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await SearchOwners(new SearchBookOwnersQuery()));
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Assign(Book));
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Revoke(Book));

        await _context.Users.DidNotReceiveWithAnyArgs().SearchAsync(default, default, default, Token);
        Assert.Empty(_context.BookLicenses.All);
    }

    [Fact]
    public async Task ListsTheBooksOfThePacksWithoutTheSrd()
    {
        Administrate();

        Assert.Equal([new BookResponse(Book, "dnd-2024", "Beispiel-Handbuch")], await ListBooks("de"));
    }

    [Fact]
    public async Task AssignsABookOnceAndRevokesIt()
    {
        Administrate();

        await Assign(Book);
        Assert.Equal([Book], (await Assign(Book)).BookIds);
        var license = Assert.Single(_context.BookLicenses.All);
        Assert.Equal((_user.Id, _context.SignedIn), (license.UserId, license.AssignedBy));

        Assert.Empty((await Revoke(Book)).BookIds);
        Assert.Empty(_context.BookLicenses.All);
    }

    [Theory]
    [InlineData("dnd-2024:unknown-book", typeof(ReferenceNotFoundException))]
    [InlineData("dnd-2024:sample-srd", typeof(ReferenceNotFoundException))]
    [InlineData("sample-book", typeof(InvalidInputException))]
    public async Task RejectsWhatIsNoBookOfAPack(string book, Type exception)
    {
        Administrate();

        await Assert.ThrowsAsync(exception, async () => await Assign(book));
    }

    [Fact]
    public async Task RejectsAnUnknownUser()
    {
        Administrate();

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await AssignHandler()
            .Handle(new AssignBookCommand(UserId.New(), Book), Token));
    }

    [Fact]
    public async Task RevokesABookWhosePackIsGone()
    {
        Administrate();
        await License(_user.Id, "dnd-2024:gone-book");

        Assert.Empty((await Revoke("dnd-2024:gone-book")).BookIds);
    }

    [Fact]
    public async Task FindsUsersWithTheirBooks()
    {
        Administrate();
        await License(_user.Id, Book);

        var page = await SearchOwners(new SearchBookOwnersQuery("  ada ", 1, 1));

        await _context.Users.Received(1).SearchAsync("ada", 1, 1, Token);
        var owner = Assert.Single(page.Owners);
        Assert.Equal((_user.Id.Value, _user.DisplayName, _user.Email), (owner.UserId, owner.DisplayName, owner.Email));
        Assert.Equal([Book], owner.BookIds);
        Assert.Equal((3, true), (page.TotalCount, page.HasNextPage));
    }

    [Fact]
    public async Task AGameMasterUnlocksAndLocksAnOwnBook()
    {
        var campaign = OwnCampaign();
        await License(_context.SignedIn, Book);
        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", false, false, true)], await CampaignBooks(campaign));

        await Unlock(campaign, Book);
        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", true, true, true)], await CampaignBooks(campaign));

        await Lock(campaign, Book);
        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", false, false, true)], await CampaignBooks(campaign));
    }

    [Fact]
    public async Task AGameMasterCannotUnlockABookThatIsNotAssigned()
    {
        var campaign = OwnCampaign();

        await Assert.ThrowsAsync<DomainException>(async () => await Unlock(campaign, Book));

        Assert.Empty(_context.BookUnlocks.All);
        Assert.Empty(await CampaignBooks(campaign));
    }

    [Fact]
    public async Task ABookOfAnotherSystemCannotBeUnlocked()
    {
        await License(_context.SignedIn, "mausritter:other-book");

        await Assert.ThrowsAsync<DomainException>(async () => await Unlock(OwnCampaign(), "mausritter:other-book"));
    }

    [Fact]
    public async Task PlayersSeeOnlyOpenBooksAndCannotSwitchThem()
    {
        var gameMaster = _context.SignedIn;
        var player = UserId.New();
        var campaign = OwnCampaign(player);
        await License(gameMaster, Book);
        await License(player, Book);
        _context.SignedIn = player;
        Assert.Empty(await CampaignBooks(campaign));
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Unlock(campaign, Book));

        _context.SignedIn = gameMaster;
        await Unlock(campaign, Book);
        _context.SignedIn = player;

        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", true, false, false)], await CampaignBooks(campaign));
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Lock(campaign, Book));
    }

    [Fact]
    public async Task StrangersDoNotFindTheCampaign()
    {
        var campaign = OwnCampaign();
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await CampaignBooks(campaign));
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Unlock(campaign, Book));
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Lock(campaign, Book));
    }

    [Fact]
    public async Task AGameMasterLocksOnlyTheOwnUnlock()
    {
        var other = _context.SignedIn;
        var second = UserId.New();
        var campaign = OwnCampaign(second, CampaignRole.GameMaster);
        await License(other, Book);
        await Unlock(campaign, Book);
        _context.SignedIn = second;

        await Lock(campaign, Book);

        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", true, false, false)], await CampaignBooks(campaign));
    }

    private void Administrate() => _context.CurrentUser.IsAdministrator.Returns(true);

    private BookCatalog Catalog() => new(_context.ContentPacks);

    private AssignBookCommandHandler AssignHandler() =>
        new(_context.Users, _context.BookLicenses, Catalog(), _context.Policy, _context.CurrentUser, _context.Clock);

    private Task License(UserId user, string book) =>
        _context.BookLicenses.AddAsync(
            BookLicense.Assign(user, BookId.From(book), UserId.New(), WorldFactory.CreatedAt), Token);

    private async Task<IReadOnlyList<BookResponse>> ListBooks(string locale = "en") =>
        await new ListBooksQueryHandler(Catalog(), _context.Policy).Handle(new ListBooksQuery(locale), Token);

    private async Task<BookOwnerPageResponse> SearchOwners(SearchBookOwnersQuery query) =>
        await new SearchBookOwnersQueryHandler(_context.Users, _context.BookLicenses, _context.Policy).Handle(query, Token);

    private async Task<BookOwnerResponse> Assign(string book) =>
        await AssignHandler().Handle(new AssignBookCommand(_user.Id, book), Token);

    private async Task<BookOwnerResponse> Revoke(string book) =>
        await new RevokeBookCommandHandler(_context.Users, _context.BookLicenses, _context.Policy)
            .Handle(new RevokeBookCommand(_user.Id, book), Token);

    private async Task Unlock(Campaign campaign, string book) =>
        await new UnlockCampaignBookCommandHandler(
                _context.Campaigns, _context.Worlds, _context.BookLicenses, _context.BookUnlocks, _context.Policy,
                _context.CurrentUser, _context.Clock)
            .Handle(new UnlockCampaignBookCommand(campaign.Id, book), Token);

    private async Task Lock(Campaign campaign, string book) =>
        await new LockCampaignBookCommandHandler(
                _context.Campaigns, _context.Worlds, _context.BookUnlocks, _context.Policy, _context.CurrentUser)
            .Handle(new LockCampaignBookCommand(campaign.Id, book), Token);

    private async Task<IReadOnlyList<CampaignBookResponse>> CampaignBooks(Campaign campaign) =>
        await new ListCampaignBooksQueryHandler(
                _context.Campaigns, _context.BookLicenses, _context.BookUnlocks, Catalog(),
                new CompendiumSourceAccess(_context.Campaigns, _context.BookUnlocks, _context.BookLicenses, _context.Policy, _context.CurrentUser),
                _context.Policy, _context.CurrentUser)
            .Handle(new ListCampaignBooksQuery(campaign.Id), Token);

    private Campaign OwnCampaign(UserId? member = null, CampaignRole role = CampaignRole.Player)
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = CampaignFactory.Start(world, _context.SignedIn);
        return _context.Has(member is { } user ? CampaignFactory.With(campaign, campaign.Members.With(user, role)) : campaign);
    }
}
