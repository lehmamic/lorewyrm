using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Books.Commands.AssignBook;
using DmTool.Application.Books.Commands.LockCampaignBook;
using DmTool.Application.Books.Commands.RevokeBook;
using DmTool.Application.Books.Commands.UnlockCampaignBook;
using DmTool.Application.Books.Queries.HasImportedBooks;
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
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Books;

public sealed class BookHandlerTests : IAsyncLifetime
{
    private const string Book = "dnd-2024:sample-book";
    private const string Srd = "dnd-2024:sample-srd";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly User _user = new UserFaker().Generate();

    public async ValueTask InitializeAsync()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
            .Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        _context.Users.FindByIdAsync(_user.Id, Arg.Any<CancellationToken>()).Returns(_user);
        _context.Users.SearchAsync(Arg.Any<string?>(), Arg.Any<IReadOnlyCollection<UserId>?>(), Arg.Any<int>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(new UserPage([_user], 3));
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task ABookThatOnlyRetiredPacksBringIsInNoListUntilTheRestore()
    {
        _context.CurrentUser.IsAdministrator.Returns(true);
        var campaign = OwnCampaign();
        await Assign(Book);
        await Unlock(campaign, Book);
        await RetireSamplePack();

        Assert.Empty(await ListBooks(includeOpen: true));
        Assert.Empty(await CampaignBooks(campaign));
        Assert.False(await HasImportedBooks(campaign));
        Assert.Empty(Assert.Single((await SearchOwners(new SearchBookOwnersQuery())).Owners).BookIds);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(async () => await Assign(Book));
        Assert.Equal(2, _context.BookLicenses.All.Count);
        Assert.Single(_context.BookUnlocks.All);

        await _context.ContentPacks.SaveAsync((await SamplePack()).Restore(_context.Clock.Now), Token);

        Assert.Equal(Book, Assert.Single(await ListBooks()).Id);
        Assert.True(Assert.Single(await CampaignBooks(campaign)).IsOpen);
        Assert.Equal([Book], Assert.Single((await SearchOwners(new SearchBookOwnersQuery())).Owners).BookIds);
    }

    [Fact]
    public async Task OwnersKeepTheBooksThatNoPackKnowsAndCanLoseAHiddenOne()
    {
        _context.CurrentUser.IsAdministrator.Returns(true);
        await Assign(Book);
        await _context.BookLicenses.AddAsync(
            BookLicense.Assign(_user.Id, BookId.From("dnd-2024:lost-book"), _context.SignedIn, _context.Clock.Now), Token);
        await RetireSamplePack();

        Assert.Equal(["dnd-2024:lost-book"], Assert.Single((await SearchOwners(new SearchBookOwnersQuery())).Owners).BookIds);
        Assert.Equal(["dnd-2024:lost-book"], (await Revoke(Book)).BookIds);
        Assert.Single(_context.BookLicenses.All);
    }

    [Fact]
    public async Task AnAdministratorKeepsAccessToTheBooksOfRetiredPacks()
    {
        _context.CurrentUser.IsAdministrator.Returns(true);
        await RetireSamplePack();

        var access = await new CompendiumSourceAccess(
                _context.Campaigns, _context.BookUnlocks, _context.BookLicenses, Catalog(), _context.Policy, _context.CurrentUser)
            .GetAsync(null, SourceScope.Character, Token);

        Assert.Contains(BookId.From(Book), access.OpenBooks);
    }

    [Fact]
    public async Task OnlyAdministratorsReachTheLicenses()
    {
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await ListBooks());
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await SearchOwners(new SearchBookOwnersQuery()));
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Assign(Book));
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Revoke(Book));

        await _context.Users.DidNotReceiveWithAnyArgs().SearchAsync(default, default, default, default, Token);
        Assert.Empty(_context.BookLicenses.All);
    }

    [Fact]
    public async Task ListsTheBooksOfThePacksWithoutTheSrd()
    {
        Administrate();

        var book = Assert.Single(await ListBooks("de"));
        Assert.Equal((Book, "dnd-2024", "Beispiel-Handbuch", true), (book.Id, book.SystemId, book.Name, book.IsLicensed));
        Assert.Equal((0, 0), (book.EntryCount, book.OwnerCount));
        Assert.Empty(book.OwnerNames);
    }

    [Fact]
    public async Task ABookShowsItsPackItsEntriesAndWhoHasIt()
    {
        Administrate();
        _context.ContentPacks.EntryCounts[BookId.From(Book)] = 12;
        foreach (var name in new[] { "Dora", "Ada", "Carl", "Bea" })
        {
            var owner = new UserFaker().Generate();
            owner.SyncFromIdentityProvider(name, owner.Email, WorldFactory.CreatedAt);
            await License(_context.Has(owner).Id, Book);
        }

        var books = await ListBooks(includeOpen: true);

        var book = books.Single(candidate => candidate.IsLicensed);
        Assert.Equal((12, 4), (book.EntryCount, book.OwnerCount));
        Assert.Equal(["Ada", "Bea", "Carl"], book.OwnerNames);
        Assert.NotEmpty(book.Version);
        Assert.Equal("D&D 5.5e (2024)", book.SystemName);
        Assert.Equal(["dnd-2024:sample-srd"], books.Where(candidate => !candidate.IsLicensed).Select(candidate => candidate.Id));
    }

    [Fact]
    public async Task ABookNamesItsSystemInTheLanguageOfTheInstalledPlugin()
    {
        Administrate();
        _context.Has(PluginOf("dnd-2024", name: "Dungeons", germanName: "Verliese"));

        Assert.Equal("Verliese", Assert.Single(await ListBooks("de")).SystemName);
        Assert.Equal("Dungeons", Assert.Single(await ListBooks("en")).SystemName);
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

        await _context.Users.Received(1).SearchAsync("ada", null, 1, 1, Token);
        var owner = Assert.Single(page.Owners);
        Assert.Equal((_user.Id.Value, _user.DisplayName, _user.Email), (owner.UserId, owner.DisplayName, owner.Email));
        Assert.Equal([Book], owner.BookIds);
        Assert.Equal((3, true), (page.TotalCount, page.HasNextPage));
    }

    [Fact]
    public async Task FindsOnlyThoseWhoHaveTheBook()
    {
        Administrate();
        await License(_user.Id, Book);
        await License(UserId.New(), "dnd-2024:other-book");

        await SearchOwners(new SearchBookOwnersQuery(BookId: Book));

        await _context.Users.Received(1).SearchAsync(
            null, Arg.Is<IReadOnlyCollection<UserId>?>(ids => ids!.Single() == _user.Id), 0, SearchBookOwnersQuery.DefaultLimit, Token);
        await Assert.ThrowsAsync<InvalidInputException>(async () => await SearchOwners(new SearchBookOwnersQuery(BookId: "no book")));
    }

    [Fact]
    public async Task AnAdministratorUnlocksABookWithoutAnAssignmentAndGetsOneLicense()
    {
        Administrate();
        var campaign = OwnCampaign();
        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", false, false, true)], await CampaignBooks(campaign));

        await Unlock(campaign, Book);
        await Unlock(campaign, Book);

        var license = Assert.Single(_context.BookLicenses.All);
        Assert.Equal((_context.SignedIn, _context.SignedIn, Book), (license.UserId, license.AssignedBy, license.BookId.Value));
        Assert.Single(_context.BookUnlocks.All);
        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", true, true, true)], await CampaignBooks(campaign));
    }

    [Fact]
    public async Task ARevokeTurnsTheSwitchOfAnAdministratorOffUntilTheyUnlockAgain()
    {
        Administrate();
        var campaign = OwnCampaign();
        await Unlock(campaign, Book);

        await _context.BookLicenses.RemoveAsync(_context.SignedIn, BookId.From(Book), Token);
        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", false, false, true)], await CampaignBooks(campaign));

        await Unlock(campaign, Book);
        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", true, true, true)], await CampaignBooks(campaign));
    }

    [Fact]
    public async Task AnUnlockStaysWhenTheAdministratorLosesTheRole()
    {
        Administrate();
        var campaign = OwnCampaign();
        await Unlock(campaign, Book);

        _context.CurrentUser.IsAdministrator.Returns(false);

        Assert.Equal([new CampaignBookResponse(Book, "Sample Handbook", true, true, true)], await CampaignBooks(campaign));
    }

    [Fact]
    public async Task ARefusedUnlockOfAnAdministratorWritesNothing()
    {
        Administrate();
        var campaign = OwnCampaign();
        await Assert.ThrowsAsync<ReferenceNotFoundException>(async () => await Unlock(campaign, "dnd-2024:unknown-book"));
        var mausritter = _context.Has(CampaignFactory.With(campaign, campaign.Members, RuleSystemId.From("mausritter")));
        await Assert.ThrowsAsync<DomainException>(async () => await Unlock(mausritter, Book));

        var player = UserId.New();
        var asPlayer = OwnCampaign(player);
        _context.SignedIn = player;
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Unlock(asPlayer, Book));

        Assert.Empty(_context.BookLicenses.All);
        Assert.Empty(_context.BookUnlocks.All);
    }

    [Fact]
    public async Task OpenRulesAreNoBookOfACampaignAndCannotBeUnlocked()
    {
        Administrate();
        var campaign = OwnCampaign();

        Assert.DoesNotContain(await CampaignBooks(campaign), book => book.BookId == Srd);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(async () => await Unlock(campaign, Srd));

        Assert.Empty(_context.BookLicenses.All);
        Assert.Empty(_context.BookUnlocks.All);
    }

    [Fact]
    public async Task TheCampaignKnowsWhetherTheServerHasBooksForItsSystem()
    {
        var campaign = OwnCampaign();
        Assert.True(await HasImportedBooks(campaign));

        _context.Has(CampaignFactory.With(campaign, campaign.Members, RuleSystemId.From("mausritter")));
        Assert.False(await HasImportedBooks(campaign));

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await HasImportedBooks(campaign));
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

    private async Task<IReadOnlyList<BookResponse>> ListBooks(string locale = "en", bool includeOpen = false) =>
        await new ListBooksQueryHandler(
                Catalog(),
                _context.ContentPacks,
                _context.BookContent,
                _context.RealSourceAccess,
                _context.BookLicenses,
                _context.Users,
                _context.RuleSystems,
                _context.Policy)
            .Handle(new ListBooksQuery(locale, includeOpen), Token);

    private async Task<bool> HasImportedBooks(Campaign campaign) =>
        await new HasImportedBooksQueryHandler(_context.Campaigns, Catalog(), _context.Policy)
            .Handle(new HasImportedBooksQuery(campaign.Id), Token);

    private async Task<ContentPack> SamplePack() =>
        (await _context.ContentPacks.FindByIdAsync(ContentPackId.From(SampleContentPack.Dnd), Token))!;

    private async Task RetireSamplePack() =>
        await _context.ContentPacks.SaveAsync((await SamplePack()).Retire(_context.Clock.Now), Token);

    private async Task<BookOwnerPageResponse> SearchOwners(SearchBookOwnersQuery query) =>
        await new SearchBookOwnersQueryHandler(_context.Users, _context.BookLicenses, Catalog(), _context.Policy).Handle(query, Token);

    private async Task<BookOwnerResponse> Assign(string book) =>
        await AssignHandler().Handle(new AssignBookCommand(_user.Id, book), Token);

    private async Task<BookOwnerResponse> Revoke(string book) =>
        await new RevokeBookCommandHandler(_context.Users, _context.BookLicenses, Catalog(), _context.Policy)
            .Handle(new RevokeBookCommand(_user.Id, book), Token);

    private async Task Unlock(Campaign campaign, string book) =>
        await new UnlockCampaignBookCommandHandler(
                _context.Campaigns,
                _context.BookLicenses,
                _context.BookUnlocks,
                Catalog(),
                _context.Policy,
                _context.CampaignResponses,
                _context.CurrentUser,
                _context.Clock)
            .Handle(new UnlockCampaignBookCommand(campaign.Id, book), Token);

    private async Task Lock(Campaign campaign, string book) =>
        await new LockCampaignBookCommandHandler(
                _context.Campaigns,
                _context.BookUnlocks,
                _context.Policy,
                _context.CampaignResponses,
                _context.CurrentUser)
            .Handle(new LockCampaignBookCommand(campaign.Id, book), Token);

    private async Task<IReadOnlyList<CampaignBookResponse>> CampaignBooks(Campaign campaign) =>
        await new ListCampaignBooksQueryHandler(
                _context.Campaigns, _context.BookLicenses, _context.BookUnlocks, Catalog(),
                new CompendiumSourceAccess(_context.Campaigns, _context.BookUnlocks, _context.BookLicenses, Catalog(), _context.Policy, _context.CurrentUser),
                _context.Policy, _context.CurrentUser)
            .Handle(new ListCampaignBooksQuery(campaign.Id), Token);

    private Campaign OwnCampaign(UserId? member = null, CampaignRole role = CampaignRole.Player)
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = CampaignFactory.Start(world, _context.SignedIn);
        return _context.Has(member is { } user ? CampaignFactory.With(campaign, campaign.Members.With(user, role)) : campaign);
    }
}
