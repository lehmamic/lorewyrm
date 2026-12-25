using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Compendium;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Compendium;

public sealed class CompendiumSourceAccessTests
{
    private static readonly BookId Phb = BookId.From("dnd-2024:phb-2024");
    private static readonly BookId Mm = BookId.From("dnd-2024:mm-2024");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();

    [Fact]
    public async Task WithoutACampaignOnlyTheSrdIsOpen()
    {
        await CampaignWith(Phb);

        Assert.Empty((await Access().GetAsync(null, SourceScope.Campaign, Token)).OpenBooks);
    }

    [Fact]
    public async Task TheOwnBooksAreOpenOnRequestAlsoWithoutACampaign()
    {
        var campaign = await CampaignWith(Phb);
        await License(_player, Mm);
        _context.SignedIn = _player;

        Assert.Equal([Mm], (await Access().GetAsync(null, SourceScope.Character, Token)).OpenBooks);
        Assert.Equal([Mm, Phb], Sorted(await Access().GetAsync(campaign.Id, SourceScope.Character, Token)));
        Assert.Equal([Mm, Phb], Sorted(await Access().GetForAsync(campaign, SourceScope.Character, Token)));
        Assert.Equal([Phb], (await Access().GetAsync(campaign.Id, SourceScope.Campaign, Token)).OpenBooks);
    }

    [Fact]
    public async Task TheBooksOfAnotherMemberStayClosed()
    {
        var campaign = await CampaignWith(Phb);
        await License(_player, Mm);
        _context.SignedIn = _gameMaster;

        Assert.Equal([Phb], (await Access().GetAsync(campaign.Id, SourceScope.Character, Token)).OpenBooks);

        _context.SignedIn = UserId.New();
        Assert.Empty((await Access().GetAsync(null, SourceScope.Character, Token)).OpenBooks);
    }

    [Fact]
    public async Task ARevokedOwnBookIsClosedAtOnce()
    {
        await License(_player, Mm);
        _context.SignedIn = _player;

        await _context.BookLicenses.RemoveAsync(_player, Mm, Token);

        Assert.Empty((await Access().GetAsync(null, SourceScope.Character, Token)).OpenBooks);
    }

    [Fact]
    public async Task OpensTheUnlockedBookForGameMasterAndPlayers()
    {
        var campaign = await CampaignWith(Phb);

        foreach (var member in new[] { _gameMaster, _player })
        {
            _context.SignedIn = member;
            Assert.Equal([Phb], (await Access().GetAsync(campaign.Id, SourceScope.Campaign, Token)).OpenBooks);
        }
    }

    [Fact]
    public async Task AnAssignedBookIsClosedUntilItIsUnlocked()
    {
        var campaign = await CampaignWith(Phb);
        await License(_gameMaster, Mm);
        _context.SignedIn = _player;

        Assert.DoesNotContain(Mm, (await Access().GetAsync(campaign.Id, SourceScope.Campaign, Token)).OpenBooks);
    }

    [Fact]
    public async Task StrangersDoNotFindTheCampaign()
    {
        var campaign = await CampaignWith(Phb);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Access().GetAsync(campaign.Id, SourceScope.Campaign, Token));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Access().GetForAsync(campaign, SourceScope.Campaign, Token));
    }

    [Fact]
    public async Task ADeletedCampaignIsNotFound()
    {
        var campaign = await CampaignWith(Phb);
        _context.SignedIn = _player;
        campaign.Delete(WorldFactory.CreatedAt);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Access().GetAsync(campaign.Id, SourceScope.Campaign, Token));
    }

    [Fact]
    public async Task ARevokedLicenseClosesTheBookAndANewOneOpensItAgain()
    {
        var campaign = await CampaignWith(Phb);
        _context.SignedIn = _player;

        await _context.BookLicenses.RemoveAsync(_gameMaster, Phb, Token);
        Assert.Empty((await Access().GetAsync(campaign.Id, SourceScope.Campaign, Token)).OpenBooks);

        await License(_gameMaster, Phb);
        Assert.Equal([Phb], (await Access().GetAsync(campaign.Id, SourceScope.Campaign, Token)).OpenBooks);
    }

    [Fact]
    public async Task AnUnlockEndsWhenItsOwnerIsNoLongerGameMaster()
    {
        var campaign = await CampaignWith(Phb);
        var successor = Copy(campaign, campaign.Members.With(_player, CampaignRole.GameMaster).With(_gameMaster, CampaignRole.Player));
        _context.SignedIn = _player;

        Assert.Empty((await Access().GetForAsync(successor, SourceScope.Campaign, Token)).OpenBooks);
    }

    [Fact]
    public async Task ABookStaysOpenWhileOneOfTwoGameMastersHasIt()
    {
        var second = UserId.New();
        var first = await CampaignWith(Phb);
        var campaign = Copy(first, first.Members.With(second, CampaignRole.GameMaster));
        await License(second, Phb);
        await _context.BookUnlocks.AddAsync(Unlock(campaign, Phb, second), Token);
        _context.SignedIn = _player;

        await _context.BookLicenses.RemoveAsync(_gameMaster, Phb, Token);

        Assert.Equal([Phb], (await Access().GetForAsync(campaign, SourceScope.Campaign, Token)).OpenBooks);
    }

    [Fact]
    public async Task AChangedRuleSystemClosesTheBooksOfTheFormerOne()
    {
        var campaign = await CampaignWith(Phb);
        _context.SignedIn = _player;

        var changed = Copy(campaign, campaign.Members, RuleSystemId.From("mausritter"));

        Assert.Empty((await Access().GetForAsync(changed, SourceScope.Campaign, Token)).OpenBooks);
    }

    [Theory]
    [InlineData(SourceScope.Campaign, false, "phb", "")]
    [InlineData(SourceScope.Campaign, true, "phb", "")]
    [InlineData(SourceScope.Reader, false, "phb", "")]
    [InlineData(SourceScope.Reader, true, "phb", "dmg mm phb")]
    [InlineData(SourceScope.Character, false, "mm phb", "mm phb")]
    [InlineData(SourceScope.Character, true, "dmg mm phb", "dmg mm phb")]
    [InlineData(SourceScope.OthersCharacter, false, "phb", "mm phb")]
    [InlineData(SourceScope.OthersCharacter, true, "phb", "mm phb")]
    public async Task TheBooksOfTheCallerDependOnTheScopeAndTheCampaign(
        SourceScope scope, bool isAdministrator, string inCampaign, string withoutCampaign)
    {
        var dmg = BookId.From("dnd-2024:dmg-2024");
        await Import(Phb, Mm, dmg);
        var campaign = await CampaignWith(Phb);
        await License(_gameMaster, Mm);
        _context.SignedIn = _gameMaster;
        _context.CurrentUser.IsAdministrator.Returns(isAdministrator);

        Assert.Equal(inCampaign, Named(await Access().GetAsync(campaign.Id, scope, Token)));
        Assert.Equal(inCampaign, Named(await Access().GetForAsync(campaign, scope, Token)));
        Assert.Equal(withoutCampaign, Named(await Access().GetAsync(null, scope, Token)));
    }

    [Fact]
    public async Task WhatIsOpenInACampaignIsTheSameForAnAdministrator()
    {
        await Import(Phb, Mm);
        var campaign = await CampaignWith(Phb);
        await License(_gameMaster, Mm);
        Administrate(_gameMaster);

        Assert.Equal([Phb], (await Access().GetAsync(campaign.Id, SourceScope.Campaign, Token)).OpenBooks);
        Assert.Empty((await Access().GetAsync(null, SourceScope.Campaign, Token)).OpenBooks);
    }

    [Theory]
    [InlineData(SourceScope.Campaign)]
    [InlineData(SourceScope.Reader)]
    [InlineData(SourceScope.Character)]
    [InlineData(SourceScope.OthersCharacter)]
    public async Task AnAdministratorDoesNotFindForeignCampaigns(SourceScope scope)
    {
        await Import(Phb, Mm);
        var campaign = await CampaignWith(Phb);
        Administrate(UserId.New());

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Access().GetAsync(campaign.Id, scope, Token));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => Access().GetForAsync(campaign, scope, Token));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task TheCharacterOfSomeoneElseGetsNoOwnBookInACampaign(bool isAdministrator)
    {
        await Import(Phb, Mm);
        var campaign = await CampaignWith(Phb);
        await License(_player, Mm);
        _context.SignedIn = _player;
        _context.CurrentUser.IsAdministrator.Returns(isAdministrator);

        Assert.Equal([Phb], (await Access().GetForAsync(campaign, SourceScope.OthersCharacter, Token)).OpenBooks);
        Assert.Equal([Mm], (await Access().GetAsync(null, SourceScope.OthersCharacter, Token)).OpenBooks);
    }

    [Fact]
    public async Task ReadingShowsOthersOnlyWhatIsUnlocked()
    {
        await Import(Phb, Mm);
        var campaign = await CampaignWith(Phb);
        await License(_player, Mm);
        _context.SignedIn = _player;

        Assert.Equal([Phb], (await Access().GetAsync(campaign.Id, SourceScope.Reader, Token)).OpenBooks);
        Assert.Empty((await Access().GetAsync(null, SourceScope.Reader, Token)).OpenBooks);
    }

    [Fact]
    public async Task TheNewestBookComesFirstUntilTheGameMasterOrdersThem()
    {
        var campaign = await CampaignWith(Phb);
        await License(_gameMaster, Mm);
        await _context.BookUnlocks.AddAsync(Unlock(campaign, Mm, _gameMaster), Token);
        await Import((Phb, "2024-09"), (Mm, "2025-02-18"));
        _context.SignedIn = _player;

        Assert.Equal([Mm, Phb], Ranked(await Access().GetForAsync(campaign, SourceScope.Campaign, Token)));

        campaign.OrderBooks([Phb, Mm], WorldFactory.CreatedAt);

        Assert.Equal([Phb, Mm], Ranked(await Access().GetForAsync(campaign, SourceScope.Campaign, Token)));
    }

    [Fact]
    public async Task BooksOfTheCampaignComeBeforeANewerOwnBook()
    {
        var campaign = await CampaignWith(Phb);
        await License(_player, Mm);
        await Import((Phb, null), (Mm, "2025-02-18"));
        _context.SignedIn = _player;

        Assert.Equal([Phb, Mm], Ranked(await Access().GetForAsync(campaign, SourceScope.Character, Token)));
        Assert.Equal([Phb], Ranked(await Access().GetForAsync(campaign, SourceScope.Campaign, Token)));
    }

    [Fact]
    public async Task TheBooksOfAnOwnerFollowTheOrderOfTheCampaignToo()
    {
        var own = BookId.From("dnd-2024:own");
        var campaign = await CampaignWith(Phb);
        await License(_gameMaster, Mm);
        await _context.BookUnlocks.AddAsync(Unlock(campaign, Mm, _gameMaster), Token);
        await License(_player, own);
        await Import((Phb, "2024-09"), (Mm, "2025-02-18"), (own, "2026-01"));

        Assert.Equal([Mm, Phb, own], Ranked(await Access().GetForOwnerAsync(_player, campaign, Token)));

        campaign.OrderBooks([Phb, Mm], WorldFactory.CreatedAt);

        Assert.Equal([Phb, Mm, own], Ranked(await Access().GetForOwnerAsync(_player, campaign, Token)));
    }

    [Fact]
    public async Task WithoutAnOwnerTheBooksAreThoseAMemberReadsInTheCampaign()
    {
        var campaign = await CampaignWith(Phb);
        await License(_gameMaster, Mm);
        await _context.BookUnlocks.AddAsync(Unlock(campaign, Mm, _gameMaster), Token);
        await License(_player, BookId.From("dnd-2024:own"));
        campaign.OrderBooks([Phb, Mm], WorldFactory.CreatedAt);
        _context.SignedIn = _player;

        var member = Ranked(await Access().GetForAsync(campaign, SourceScope.Campaign, Token));

        Assert.Equal([Phb, Mm], member);
        Assert.Equal(member, Ranked(await Access().GetForOwnerAsync(null, campaign, Token)));
    }

    [Fact]
    public async Task WithoutACampaignOnlyTheDateCountsAndUnknownBooksAreTheOldest()
    {
        var gone = BookId.From("dnd-2024:gone");
        foreach (var book in new[] { gone, Phb, Mm })
        {
            await License(_player, book);
        }

        await Import((Phb, "2024-09"), (Mm, "2025-02-18"));
        _context.SignedIn = _player;

        Assert.Equal([Mm, Phb, gone], Ranked(await Access().GetAsync(null, SourceScope.Character, Token)));
    }

    [Fact]
    public async Task ABookOfARetiredPackKeepsItsDateUnlessAnActivePackHasIt()
    {
        foreach (var book in new[] { Phb, Mm })
        {
            await License(_player, book);
        }

        await Import((Phb, "2024-09"), (Mm, "2025-02-18"));
        var pack = (await _context.ContentPacks.FindByIdAsync(ContentPackId.From("books"), Token))!;
        await _context.ContentPacks.SaveAsync(pack.Retire(WorldFactory.CreatedAt), Token);
        _context.SignedIn = _player;

        Assert.Equal([Mm, Phb], Ranked(await Access().GetAsync(null, SourceScope.Character, Token)));

        await ImportAs("replacement", (Mm, "2024-01"));

        Assert.Equal([Phb, Mm], Ranked(await Access().GetAsync(null, SourceScope.Character, Token)));
    }

    private void Administrate(UserId user)
    {
        _context.SignedIn = user;
        _context.CurrentUser.IsAdministrator.Returns(true);
    }

    private Task Import(params BookId[] books) => Import([.. books.Select(book => (book, (string?)null))]);

    private Task Import(params (BookId Id, string? Published)[] books) => ImportAs("books", books);

    private Task ImportAs(string packId, params (BookId Id, string? Published)[] books) =>
        _context.ContentPacks.SaveAsync(
            new ContentPack(
                ContentPackId.From(packId),
                RuleSystemCatalog.DnD2024,
                "1.0.0",
                "en",
                ["en"],
                [.. books.Select(book => new ContentSource(
                    book.Id.Source,
                    SourceKind.Book,
                    new LocalizedText(new Dictionary<string, string> { ["en"] = book.Id.Source }),
                    "x",
                    null,
                    book.Published is null ? null : PublicationDate.From(book.Published)))],
                "hash",
                0,
                WorldFactory.CreatedAt),
            Token);

    private static string Named(SourceAccess access) =>
        string.Join(' ', access.OpenBooks.Select(book => book.Source.Split('-')[0]).Order(StringComparer.Ordinal));

    private static IEnumerable<BookId> Ranked(SourceAccess access) => access.Tiers.Select(tier => Assert.Single(tier));

    private static IEnumerable<BookId> Sorted(SourceAccess access) =>
        access.OpenBooks.OrderBy(book => book.Value, StringComparer.Ordinal);

    private CompendiumSourceAccess Access() =>
        new(_context.Campaigns, _context.BookUnlocks, _context.BookLicenses, new BookCatalog(_context.ContentPacks),
            _context.Policy, _context.CurrentUser);

    private Task License(UserId user, BookId book) => _context.BookLicenses.AddAsync(Assigned(user, book), Token);

    private static BookLicense Assigned(UserId user, BookId book) =>
        BookLicense.Assign(user, book, UserId.New(), WorldFactory.CreatedAt);

    private static BookUnlock Unlock(Campaign campaign, BookId book, UserId gameMaster) =>
        BookUnlock.Create(campaign, book, gameMaster, [Assigned(gameMaster, book)], WorldFactory.CreatedAt);

    private async Task<Campaign> CampaignWith(BookId book)
    {
        var started = CampaignFactory.Start(WorldFactory.Own(_gameMaster), _gameMaster);
        var campaign = _context.Has(Copy(started, started.Members.With(_player, CampaignRole.Player)));
        await License(_gameMaster, book);
        await _context.BookUnlocks.AddAsync(Unlock(campaign, book, _gameMaster), Token);
        return campaign;
    }

    private static Campaign Copy(Campaign campaign, CampaignMembers members, RuleSystemId? system = null) =>
        CampaignFactory.With(campaign, members, system);
}
