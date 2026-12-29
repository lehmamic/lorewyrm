using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterAliases;
using DmTool.Application.Links;
using DmTool.Application.Links.Queries.ListCampaignLinkTargets;
using DmTool.Application.Links.Queries.ListCompendiumLinkTargets;
using DmTool.Application.Links.Queries.ListWorldLinkTargets;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Links;

public sealed class LinkTargetTests
{
    private const string CampaignBook = "lantern-atlas";
    private const string OwnBook = "mire-codex";

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly World _world;
    private readonly Campaign _campaign;
    private readonly Article _npc;
    private readonly Character _mine;

    public LinkTargetTests()
    {
        _world = _context.Has(WorldFactory.Own(_gameMaster));
        var members = CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player);
        _campaign = _context.Has(CampaignFactory.With(CampaignFactory.Start(_world, _gameMaster), members));
        _context.SignedIn = _gameMaster;

        _context.Articles.Seed(ArticleFactory.InWorld(_world, "Port Lantern"));
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "The heist"));
        _npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Captain Vex", ArticleCategory.Person));
        _npc.ChangeAliases(ContentLanguage.English, ["The Grey"], WorldFactory.CreatedAt);
        _mine = AddCharacter(_player, "Mira");
        AddCharacter(_gameMaster, "Tarn");
        AddCharacter(_player, null);
        _context.Statblocks.AddAsync(
            Statblock.Create(_campaign.Id, "Dock Guard", "{}", null, StateVersions.Current, WorldFactory.CreatedAt), Token);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AGameMasterLinksToEverythingWithAName()
    {
        var targets = await CampaignTargetsAsync();

        Assert.Equal(
            ["Captain Vex", "Dock Guard", "Mira", "Port Lantern", "Tarn", "The heist"],
            targets.Select(target => target.Name).Order(StringComparer.Ordinal));
        var npc = targets.Single(target => target.Name == "Captain Vex");
        Assert.Equal(
            (LinkTargetKind.Article, _npc.Id.Value, ArticleCategory.Person, true),
            (npc.Kind, npc.Id, npc.Category!.Value, npc.IsCampaignArticle));
        Assert.Equal(["The Grey"], npc.Aliases);
        Assert.False(targets.Single(target => target.Name == "Port Lantern").IsCampaignArticle);
    }

    [Fact]
    public async Task APlayerLinksOnlyToWhatTheyMayOpen()
    {
        _context.SignedIn = _player;
        Assert.Equal(["Mira"], (await CampaignTargetsAsync()).Select(target => target.Name));

        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);

        Assert.Equal(["Captain Vex", "Mira"], (await CampaignTargetsAsync()).Select(target => target.Name));
    }

    [Fact]
    public async Task AsPlayersAGameMasterLinksOnlyToWhatEveryPlayerMayOpen()
    {
        Assert.Empty(await CampaignTargetsAsync(asPlayers: true));

        _npc.ChangeStatus(ArticleStatus.Ready, WorldFactory.CreatedAt);
        Assert.Empty(await CampaignTargetsAsync(asPlayers: true));

        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        Assert.Equal(["Captain Vex"], (await CampaignTargetsAsync(asPlayers: true)).Select(target => target.Name));

        var shared = _context.Articles.Seed(ArticleFactory.InWorld(_world, "Old map"));
        shared.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        Assert.Equal(["Captain Vex"], (await CampaignTargetsAsync(asPlayers: true)).Select(target => target.Name));

        _context.Has(WorldFactory.InheritingFrom(_world, _campaign));
        Assert.Equal(
            ["Captain Vex", "Old map"],
            (await CampaignTargetsAsync(asPlayers: true)).Select(target => target.Name).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task OnlyArticlesHaveNamesInALanguage()
    {
        var targets = await CampaignTargetsAsync();

        Assert.All(targets, target => Assert.Equal(target.Kind == LinkTargetKind.Article, target.Texts.Count > 0));
    }

    [Fact]
    public async Task DeletedArticlesAreNoTargets()
    {
        _npc.Delete(WorldFactory.CreatedAt);

        Assert.DoesNotContain(await CampaignTargetsAsync(), target => target.Name == "Captain Vex");
    }

    [Fact]
    public async Task AWorldLinksOnlyToItsArticles() =>
        Assert.Equal("Port Lantern", Assert.Single(await WorldTargetsAsync()).Name);

    [Fact]
    public async Task StrangersFindNothing()
    {
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(CampaignTargetsAsync);
        await Assert.ThrowsAsync<ResourceNotFoundException>(WorldTargetsAsync);
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await new ListCompendiumLinkTargetsQueryHandler(
                _context.Compendium, _context.RealSourceAccess, _context.EntryReplacementCatalog)
            .Handle(new ListCompendiumLinkTargetsQuery("dnd-2024", _campaign.Id, SourceScope.Campaign, "en"), Token));
    }

    [Fact]
    public async Task EntriesOfLockedBooksAreNoTargets()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry());

        Assert.Empty(await CompendiumNamesAsync());

        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        Assert.Equal(["Ember Dart"], await CompendiumNamesAsync());
        Assert.Equal(["Glutpfeil"], await CompendiumNamesAsync("de"));

        _context.SourceAccess.UnlockedBooks.Clear();
        Assert.Empty(await CompendiumNamesAsync());
    }

    [Fact]
    public async Task EntriesOfOtherSystemsAndRemovedEntriesAreNoTargets()
    {
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("mausritter:item:twig-spear", "mausritter-sample"));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(removedAt: WorldFactory.CreatedAt));

        Assert.Empty(await CompendiumNamesAsync());
    }

    [Theory]
    [InlineData(SourceScope.Character, false, false, "Codex Ember, Mire Step, Rope Knot")]
    [InlineData(SourceScope.Character, true, false, "Atlas Ember, Lantern Oath, Mire Step, Rope Knot")]
    [InlineData(SourceScope.OthersCharacter, true, false, "Atlas Ember, Lantern Oath, Rope Knot")]
    [InlineData(SourceScope.OthersCharacter, true, true, "Atlas Ember, Lantern Oath, Rope Knot")]
    [InlineData(SourceScope.OthersCharacter, false, false, "Codex Ember, Mire Step, Rope Knot")]
    [InlineData(SourceScope.OthersCharacter, false, true, "Codex Ember, Mire Step, Rope Knot")]
    [InlineData(SourceScope.Reader, true, false, "Atlas Ember, Lantern Oath, Rope Knot")]
    [InlineData(SourceScope.Reader, false, false, "Ember Dart, Rope Knot")]
    public async Task TheNamesFollowTheBooksOfTheScope(SourceScope scope, bool inCampaign, bool isAdministrator, string names)
    {
        await SeedBooksAsync();
        _context.SignedIn = _player;
        _context.CurrentUser.IsAdministrator.Returns(isAdministrator);

        var targets = await BookTargetsAsync(scope, inCampaign ? _campaign.Id : null);

        Assert.Equal(names, string.Join(", ", targets.Select(target => target.Name).Order(StringComparer.Ordinal)));
    }

    [Theory]
    [InlineData(SourceScope.Campaign)]
    [InlineData(SourceScope.Reader)]
    [InlineData(SourceScope.Character)]
    [InlineData(SourceScope.OthersCharacter)]
    public async Task AStrangerGetsNoNameOfACampaignAlsoAsAdministrator(SourceScope scope)
    {
        await SeedBooksAsync();
        _context.SignedIn = UserId.New();
        _context.CurrentUser.IsAdministrator.Returns(true);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => BookTargetsAsync(scope, _campaign.Id));
    }

    [Theory]
    [InlineData(true, "Atlasglut, Fußknoten, Laternenschwur, Moorschritt")]
    [InlineData(false, "Codexglut, Fußknoten, Moorschritt")]
    public async Task TheNamesAreInTheLanguageOfTheReader(bool inCampaign, string names)
    {
        await SeedBooksAsync();
        _context.SignedIn = _player;

        var targets = await BookTargetsAsync(SourceScope.Character, inCampaign ? _campaign.Id : null, locale: "de");

        Assert.Equal(names, string.Join(", ", targets.Select(target => target.Name).Order(StringComparer.Ordinal)));
    }

    [Fact]
    public async Task AnUnknownRuleSystemHasNoNames()
    {
        await SeedBooksAsync();
        _context.SignedIn = _player;

        Assert.Empty(await BookTargetsAsync(SourceScope.Character, campaignId: null, "lantern-guild"));
    }

    [Fact]
    public async Task AMalformedRuleSystemIsRefused() =>
        await Assert.ThrowsAsync<InvalidInputException>(
            () => BookTargetsAsync(SourceScope.Character, campaignId: null, "Not a system"));

    [Fact]
    public async Task UpdatingAnArticleWithoutAliasesKeepsThem()
    {
        Assert.Equal(["The Grey"], (await UpdateNpcAsync(null)).Aliases);
        Assert.Equal(["Vexar"], (await UpdateNpcAsync(["Vexar"])).Aliases);
        Assert.Empty((await UpdateNpcAsync([])).Aliases);
    }

    [Fact]
    public async Task OwnersAndGameMastersChangeTheAliasesOfACharacter()
    {
        _context.SignedIn = _player;
        Assert.Equal(["Red Mira"], (await ChangeAliasesAsync("Red Mira")).Aliases);

        _context.SignedIn = _gameMaster;
        Assert.Equal(["Mirabel"], (await ChangeAliasesAsync("Mirabel")).Aliases);

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAliasesAsync("Nobody"));
    }

    private async Task SeedBooksAsync()
    {
        var atlas = BookId.From($"dnd-2024:{CampaignBook}");
        var codex = BookId.From($"dnd-2024:{OwnBook}");
        var assigned = BookLicense.Assign(_gameMaster, atlas, UserId.New(), WorldFactory.CreatedAt);
        await _context.BookLicenses.AddAsync(assigned, Token);
        await _context.BookUnlocks.AddAsync(
            BookUnlock.Create(_campaign, atlas, _gameMaster, [assigned], WorldFactory.CreatedAt), Token);
        await _context.BookLicenses.AddAsync(
            BookLicense.Assign(_player, codex, UserId.New(), WorldFactory.CreatedAt), Token);

        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            "dnd-2024:spell:ember-dart",
            CompendiumEntryFactory.SrdLayer(name: CompendiumEntryFactory.Text("Ember Dart", "Glutpfeil")),
            BookLayer(CampaignBook, "Atlas Ember", "Atlasglut"),
            BookLayer(OwnBook, "Codex Ember", "Codexglut")));
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            "dnd-2024:item:rope-knot",
            CompendiumEntryFactory.SrdLayer(name: CompendiumEntryFactory.Text("Rope Knot", "Fußknoten"))));
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            "dnd-2024:feat:lantern-oath", BookLayer(CampaignBook, "Lantern Oath", "Laternenschwur")));
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            "dnd-2024:spell:mire-step", BookLayer(OwnBook, "Mire Step", "Moorschritt")));
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            "dnd-2024:spell:sealed-word", BookLayer("sealed-ledger", "Sealed Word", "Siegelwort")));
    }

    private static EntryLayer BookLayer(string book, string en, string de) =>
        CompendiumEntryFactory.Layer(
            $"{book}-pack",
            [new EntrySource(book, SourceKind.Book, 1)],
            name: CompendiumEntryFactory.Text(en, de));

    private async Task<IReadOnlyList<CompendiumLinkTargetResponse>> BookTargetsAsync(
        SourceScope scope, CampaignId? campaignId, string systemId = "dnd-2024", string locale = "en") =>
        await new ListCompendiumLinkTargetsQueryHandler(
                _context.Compendium, _context.RealSourceAccess, _context.EntryReplacementCatalog)
            .Handle(new ListCompendiumLinkTargetsQuery(systemId, campaignId, scope, locale), Token);

    private Character AddCharacter(UserId owner, string? name)
    {
        var character = Character.Start(
            _campaign.Id, owner, _campaign.RuleSystemId, "creation", "class", "{}", StateVersions.Current, WorldFactory.CreatedAt);
        character.SaveDraft("class", "{}", name, WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private Task<IReadOnlyList<LinkTargetResponse>> CampaignTargetsAsync() => CampaignTargetsAsync(asPlayers: false);

    private async Task<IReadOnlyList<LinkTargetResponse>> CampaignTargetsAsync(bool asPlayers) =>
        await new ListCampaignLinkTargetsQueryHandler(
                _context.Campaigns,
                _context.Articles,
                _context.Characters,
                _context.Statblocks,
                _context.Scopes,
                _context.CharacterAccess,
                _context.Policy,
                _context.Readers)
            .Handle(new ListCampaignLinkTargetsQuery(_campaign.Id, asPlayers), Token);

    private async Task<IReadOnlyList<LinkTargetResponse>> WorldTargetsAsync() =>
        await new ListWorldLinkTargetsQueryHandler(_context.Articles, _context.Scopes, _context.Policy, _context.Readers)
            .Handle(new ListWorldLinkTargetsQuery(_world.Id), Token);

    private async Task<IEnumerable<string>> CompendiumNamesAsync(string locale = "en") =>
        (await new ListCompendiumLinkTargetsQueryHandler(
                _context.Compendium, _context.SourceAccess, _context.EntryReplacementCatalog)
            .Handle(
                new ListCompendiumLinkTargetsQuery("dnd-2024", _context.SourceAccess.CampaignWithBooks, SourceScope.Campaign, locale),
                Token))
        .Select(target => target.Name);

    private async Task<ArticleResponse> UpdateNpcAsync(IReadOnlyList<string>? aliases) =>
        await new UpdateArticleCommandHandler(
                _context.Articles,
                _context.Scopes,
                _context.ArticleDetails,
                _context.NpcReferences,
                _context.NpcFightMaximums,
                _context.ArticleResponses,
                _context.Policy,
                _context.Readers,
                _context.Clock)
            .Handle(
                new UpdateArticleCommand(
                    _npc.Id, _npc.Text().Name, _npc.Category, _npc.Status, null, null, null, [], Aliases: aliases),
                Token);

    private async Task<CharacterResponse> ChangeAliasesAsync(string alias) =>
        await new ChangeCharacterAliasesCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterAliasesCommand(_mine.Id, [alias]), Token);
}
