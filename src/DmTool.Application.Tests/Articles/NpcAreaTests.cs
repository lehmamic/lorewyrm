using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.SetNpcStatblock;
using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListCampaignNpcs;
using DmTool.Application.Articles.Queries.ListNpcAppearances;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Exceptions;
using DmTool.Application.Statblocks;
using DmTool.Application.Statblocks.Queries.ListStatblockNpcs;
using DmTool.Domain;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Articles;

public sealed class NpcAreaTests : IAsyncLifetime
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";
    private const string LinkId = "QXJ0aWNsZTp2ZXg=";

    private const string StatblockPack =
        """{ "entries": [], "statblock": { "entryTypes": ["monster"], "fields": [] } }""";

    private readonly HandlerContext _context = new();
    private readonly InMemoryEncounterRepository _encounters = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly World _world;
    private readonly Campaign _campaign;
    private readonly Article _npc;

    public NpcAreaTests()
    {
        _world = _context.Has(WorldFactory.Own(_gameMaster));
        var members = CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player);
        _campaign = _context.Has(CampaignFactory.With(CampaignFactory.Start(_world, _gameMaster), members));
        _context.Has(Plugin("1.0.0", pack: StatblockPack));
        _context.SignedIn = _gameMaster;
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        _npc = Seed("Captain Vex", ArticleCategory.Person);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        await new ImportContentPackCommandHandler(
                _context.Compendium,
                _context.BookContent,
                _context.ContentPacks,
                _context.Images,
                _context.RuleSystems,
                _context.Clock)
            .Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task AGameMasterListsOnlyNpcsWithRoleFactionAndPlace()
    {
        Seed("The heist", ArticleCategory.Plot);
        Seed("Abel", ArticleCategory.Person);
        ReferToHiddenGuildAndPort();

        var npcs = await ListAsync();

        Assert.Equal(["Abel", "Captain Vex"], npcs.Select(npc => npc.Name));
        Assert.Equal(("Captain", "Secret Guild", "Port Lantern"), (npcs[1].Role, npcs[1].Faction, npcs[1].Location));
    }

    [Fact]
    public async Task APlayerListsPublishedNpcsWithoutNamesTheyMayNotRead()
    {
        Seed("Abel", ArticleCategory.Person);
        ReferToHiddenGuildAndPort();
        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        _context.SignedIn = _player;

        var npc = Assert.Single(await ListAsync());

        Assert.Equal("Captain Vex", npc.Name);
        Assert.Equal(("Captain", null, null), (npc.Role, npc.Faction, npc.Location));
    }

    [Fact]
    public async Task APlayerSeesARoleTakenFromAHiddenArticleOnlyAfterItWasSetAsText()
    {
        _npc.TakeRoleFrom(Seed("Captain", ArticleCategory.Profession), WorldFactory.CreatedAt);
        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);

        Assert.Equal(("Captain", "Captain"), await RolesAsync(_gameMaster));
        Assert.Equal((null, null), await RolesAsync(_player));

        _npc.ChangeRole("Captain", WorldFactory.CreatedAt);

        Assert.Equal(("Captain", "Captain"), await RolesAsync(_player));
    }

    [Fact]
    public async Task ARoleTakenFromAWorldArticleFollowsTheAccessToThatArticle()
    {
        var captain = _context.Articles.Seed(ArticleFactory.InWorld(_world, "Captain", ArticleCategory.Profession));
        _npc.TakeRoleFrom(captain, WorldFactory.CreatedAt);
        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);

        Assert.Equal((null, null), await RolesAsync(_player));

        _context.Has(WorldFactory.InheritingFrom(_world, _campaign));
        Assert.Equal((null, null), await RolesAsync(_player));

        captain.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        Assert.Equal(("Captain", "Captain"), await RolesAsync(_player));

        captain.Delete(WorldFactory.CreatedAt);
        Assert.Equal((null, null), await RolesAsync(_player));
        Assert.Equal(("Captain", "Captain"), await RolesAsync(_gameMaster));
    }

    [Fact]
    public async Task AnNpcNamesTheArticleItBelongsToOnlyToThoseWhoMayReadIt()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        _npc.ChangeParent(plot, [], WorldFactory.CreatedAt);
        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);

        Assert.Equal(new NpcParentResponse(plot.Id.Value, "The heist"), Assert.Single(await ListAsync()).Parent);
        _context.SignedIn = _player;
        Assert.Null(Assert.Single(await ListAsync()).Parent);

        plot.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        Assert.Equal("The heist", Assert.Single(await ListAsync()).Parent?.Name);

        plot.Delete(WorldFactory.CreatedAt);
        Assert.Null(Assert.Single(await ListAsync()).Parent);
        _context.SignedIn = _gameMaster;
        Assert.Null(Assert.Single(await ListAsync()).Parent);
    }

    [Fact]
    public async Task AStrangerListsNothing()
    {
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(ListAsync);
    }

    [Fact]
    public async Task AStatblockIsSetAndRemovedWithoutTouchingTheRest()
    {
        _npc.ChangeNpc(new NpcDetails("Scarred", null, null, null, null, "A spy", null, []), WorldFactory.CreatedAt);
        var own = await AddStatblockAsync(_campaign.Id);

        var entry = await SetAsync(new NpcStatblockData(CaveToad));
        var statblock = await SetAsync(new NpcStatblockData(StatblockId: own.Id));
        var removed = await SetAsync(null);

        Assert.Equal(CaveToad, entry.Npc?.Statblock?.EntryId);
        Assert.Equal(own.Id.Value, statblock.Npc?.Statblock?.StatblockId);
        Assert.Null(removed.Npc?.Statblock);
        Assert.Equal(("Scarred", "A spy"), (removed.Npc?.Appearance, removed.Npc?.Secret));
    }

    [Fact]
    public async Task AStatblockOfAnotherCampaignOrForAnythingButAnNpcIsRefused()
    {
        var foreign = await AddStatblockAsync(CampaignId.New());
        var plot = Seed("The heist", ArticleCategory.Plot);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => SetAsync(new NpcStatblockData(StatblockId: foreign.Id)));
        await Assert.ThrowsAsync<DomainException>(() => SetAsync(null, plot));
    }

    [Fact]
    public async Task APlayerNeitherSetsAStatblockNorSeesUsageAndAppearances()
    {
        var own = await AddStatblockAsync(_campaign.Id);
        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        _context.SignedIn = _player;

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => SetAsync(new NpcStatblockData(CaveToad)));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => UsersOfAsync(own));
        await Assert.ThrowsAsync<ResourceNotFoundException>(AppearancesAsync);
    }

    [Fact]
    public async Task AStatblockNamesTheLiveNpcsThatUseIt()
    {
        var own = await AddStatblockAsync(_campaign.Id);
        var deleted = Seed("Old Vex", ArticleCategory.Person);
        Seed("Abel", ArticleCategory.Person);
        await SetAsync(new NpcStatblockData(StatblockId: own.Id));
        await SetAsync(new NpcStatblockData(StatblockId: own.Id), deleted);
        deleted.Delete(WorldFactory.CreatedAt);

        Assert.Equal("Captain Vex", Assert.Single(await UsersOfAsync(own)).Name);
    }

    [Theory]
    [InlineData("They meet Captain Vex at the pier.", true)]
    [InlineData("Captain Vexs ship is gone.", true)]
    [InlineData("The Harbour Fox waits.", true)]
    [InlineData("A [friend](ref:article:QXJ0aWNsZTp2ZXg%3D) waits.", true)]
    [InlineData("A [friend](/campaigns/abc/articles/QXJ0aWNsZTp2ZXg%3D) waits.", true)]
    [InlineData("A [friend](/campaigns/abc/npcs/QXJ0aWNsZTp2ZXg=) waits.", true)]
    [InlineData("Captain Vexford is someone else.", false)]
    [InlineData("captain vex in lower case.", false)]
    [InlineData("The short name Vex is too ambiguous.", false)]
    [InlineData("[Captain Vex](ref:article:c29tZW9uZQ%3D%3D) is someone else.", false)]
    public async Task AnNpcAppearsWhereATextLinksOrNamesIt(string content, bool appears)
    {
        _npc.ChangeAliases(["Harbour Fox", "Vex"], WorldFactory.CreatedAt);
        Write(Seed("The pier", ArticleCategory.Scene), content);
        Write(Seed("Some place", ArticleCategory.Building), content);

        Assert.Equal(appears ? ["The pier"] : [], (await AppearancesAsync()).Articles.Select(article => article.Name));
    }

    [Fact]
    public async Task AnNpcAppearsInItsParentAndInFightsWithTheirScenes()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        var scene = Seed("The ambush", ArticleCategory.Scene);
        _npc.ChangeParent(plot, [], WorldFactory.CreatedAt);
        var fight = Encounter.Create(_campaign.Id, "Deck fight", scene.Id, null, WorldFactory.CreatedAt);
        fight.ChangeCombatants(
            [new Combatant(CombatantId.New(), "Vex", CombatantSource.OfNpc(_npc.Id), CombatantSide.Enemy, 1, [])],
            WorldFactory.CreatedAt);
        await _encounters.AddAsync(fight, Token);
        await _encounters.AddAsync(
            Encounter.Create(_campaign.Id, "Rats", null, null, WorldFactory.CreatedAt), Token);

        var appearances = await AppearancesAsync();

        Assert.Equal(["The ambush", "The heist"], appearances.Articles.Select(article => article.Name));
        Assert.Equal("Deck fight", Assert.Single(appearances.Encounters).Name);
    }

    private Article Seed(string name, ArticleCategory category) =>
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, name, category));

    private static void Write(Article article, string content) =>
        article.Update(article.Name, article.Category, article.Status, null, content, WorldFactory.CreatedAt);

    private void ReferToHiddenGuildAndPort()
    {
        _npc.ChangeRole("Captain", WorldFactory.CreatedAt);
        _npc.ReplaceReferences(
            [
                (ArticleReferenceFields.Faction, Seed("Secret Guild", ArticleCategory.Organisation)),
                (ArticleReferenceFields.Location, _context.Articles.Seed(ArticleFactory.InWorld(_world, "Port Lantern"))),
            ],
            WorldFactory.CreatedAt);
    }

    private async Task<Statblock> AddStatblockAsync(CampaignId campaignId)
    {
        var statblock = Statblock.Create(campaignId, "Guard", "{}", null, WorldFactory.CreatedAt);
        await _context.Statblocks.AddAsync(statblock, Token);
        return statblock;
    }

    private async Task<IReadOnlyList<NpcSummaryResponse>> ListAsync() =>
        await new ListCampaignNpcsQueryHandler(_context.Articles, _context.Campaigns, _context.Scopes, _context.Policy)
            .Handle(new ListCampaignNpcsQuery(_campaign.Id), Token);

    private async Task<(string? Listed, string? Read)> RolesAsync(UserId viewer)
    {
        _context.SignedIn = viewer;
        var read = await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.Policy)
            .Handle(new GetArticleQuery(_npc.Id), Token);

        return (Assert.Single(await ListAsync()).Role, read!.Role);
    }

    private async Task<ArticleResponse> SetAsync(NpcStatblockData? statblock, Article? article = null) =>
        await new SetNpcStatblockCommandHandler(
                _context.Articles, _context.Scopes, _context.NpcReferences, _context.Policy, _context.Clock)
            .Handle(new SetNpcStatblockCommand((article ?? _npc).Id, statblock), Token);

    private async Task<IReadOnlyList<ArticleSummaryResponse>> UsersOfAsync(Statblock statblock) =>
        await new ListStatblockNpcsQueryHandler(
                _context.Statblocks, _context.Articles, new StatblockAccess(_context.Campaigns), _context.Policy)
            .Handle(new ListStatblockNpcsQuery(statblock.Id), Token);

    private async Task<NpcAppearancesResponse> AppearancesAsync() =>
        await new ListNpcAppearancesQueryHandler(_context.Articles, _encounters, _context.Scopes, _context.Policy)
            .Handle(new ListNpcAppearancesQuery(_npc.Id, LinkId), Token);
}
