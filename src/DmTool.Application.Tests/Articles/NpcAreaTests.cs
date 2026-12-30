using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.SetArticleNpc;
using DmTool.Application.Articles.Commands.SetNpcStatblock;
using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListAssignedNpcs;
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
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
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
        _npc.TakeRoleFrom(ContentLanguage.English, Seed("Captain", ArticleCategory.Profession), WorldFactory.CreatedAt);
        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);

        Assert.Equal(("Captain", "Captain"), await RolesAsync(_gameMaster));
        Assert.Equal((null, null), await RolesAsync(_player));

        _npc.ChangeRole(ContentLanguage.English, "Captain", WorldFactory.CreatedAt);

        Assert.Equal(("Captain", "Captain"), await RolesAsync(_player));
    }

    [Fact]
    public async Task ARoleTakenFromAWorldArticleFollowsTheAccessToThatArticle()
    {
        var captain = _context.Articles.Seed(ArticleFactory.InWorld(_world, "Captain", ArticleCategory.Profession));
        _npc.TakeRoleFrom(ContentLanguage.English, captain, WorldFactory.CreatedAt);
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
        _npc.ChangeNpc(new NpcTexts("Scarred", null, null, null, null, "A spy"), WorldFactory.CreatedAt);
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
        _npc.ChangeAliases(ContentLanguage.English, ["Harbour Fox", "Vex"], WorldFactory.CreatedAt);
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
        await FightAsync(scene);
        await _encounters.AddAsync(
            Encounter.Create(_campaign.Id, "Rats", [], null, WorldFactory.CreatedAt), Token);

        var appearances = await AppearancesAsync();

        Assert.Equal(["The ambush", "The heist"], appearances.Articles.Select(article => article.Name));
        Assert.Equal("Deck fight", Assert.Single(appearances.Encounters).Name);
    }

    [Fact]
    public async Task APlotOrSceneListsItsNpcsAndThoseOfThePlotsAbove()
    {
        var saga = Seed("The saga", ArticleCategory.Plot);
        var chapter = Seed("A chapter", ArticleCategory.Plot);
        chapter.ChangeParent(saga, [], WorldFactory.CreatedAt);
        var folder = Seed("Notes", ArticleCategory.General);
        folder.ChangeParent(chapter, [saga.Id], WorldFactory.CreatedAt);
        var scene = Seed("The pier", ArticleCategory.Scene);
        scene.ChangeParent(folder, [chapter.Id, saga.Id], WorldFactory.CreatedAt);
        var (abel, bo, cleo) = (Person("Abel"), Person("Bo"), Person("Cleo"));
        _npc.ChangeRole(ContentLanguage.English, "Captain", WorldFactory.CreatedAt);

        await AssignAsync(saga, _npc);
        await AssignAsync(saga, abel);
        await AssignAsync(chapter, abel);
        await AssignAsync(chapter, bo);
        await AssignAsync(scene, bo);
        await AssignAsync(scene, cleo);

        Assert.Equal(
            [("Abel", "A chapter"), ("Bo", "The pier"), ("Captain Vex", "The saga"), ("Cleo", "The pier")],
            (await AssignedAsync(scene)).Select(npc => (npc.Name, npc.SourceName)));
        Assert.Equal(
            [("Abel", "A chapter"), ("Bo", "A chapter"), ("Captain Vex", "The saga"), ("Cleo", "The pier")],
            (await AssignedAsync(chapter)).Select(npc => (npc.Name, npc.SourceName)));
        Assert.Equal("Captain", (await AssignedAsync(scene))[2].Role);

        cleo.Delete(WorldFactory.CreatedAt);
        bo.Update(ContentLanguage.English, "Bo", ArticleCategory.Organisation, null, null, null, WorldFactory.CreatedAt);

        Assert.Equal(["Abel", "Captain Vex"], (await AssignedAsync(scene)).Select(npc => npc.Name));
    }

    [Fact]
    public async Task AnNpcOfASceneShowsInEveryPlotAboveButInNoOtherScene()
    {
        var saga = Seed("The saga", ArticleCategory.Plot);
        var chapter = Below(saga, "A chapter", ArticleCategory.Plot);
        var folder = Below(chapter, "Notes", ArticleCategory.General);
        var pier = Below(folder, "The pier", ArticleCategory.Scene);
        var ship = Below(pier, "The ship", ArticleCategory.Scene);
        var market = Below(chapter, "The market", ArticleCategory.Scene);
        var sequel = Below(saga, "The sequel", ArticleCategory.Plot);
        var harbour = Below(sequel, "The harbour", ArticleCategory.Scene);

        await AssignAsync(ship, _npc);

        Assert.Equal([("Captain Vex", "The ship")], await SourcesAsync(chapter));
        Assert.Equal([("Captain Vex", "The ship")], await SourcesAsync(saga));
        foreach (var other in new[] { pier, market, sequel, harbour })
        {
            Assert.Empty(await AssignedAsync(other));
        }

        Assert.Empty(saga.AssignedNpcs.Value);
        await AssignAsync(saga, _npc, isAssigned: false);
        Assert.Equal([("Captain Vex", "The ship")], await SourcesAsync(saga));

        await AssignAsync(ship, _npc, isAssigned: false);
        Assert.Empty(await AssignedAsync(chapter));
        Assert.Empty(await AssignedAsync(saga));
    }

    [Fact]
    public async Task AnNpcFromBelowCanStillBeAssignedToThePlotForAllItsScenes()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        var pier = Below(plot, "The pier", ArticleCategory.Scene);
        var market = Below(plot, "The market", ArticleCategory.Scene);
        await AssignAsync(pier, _npc);

        await AssignAsync(plot, _npc);

        Assert.Equal([("Captain Vex", "The heist")], await SourcesAsync(plot));
        Assert.Equal([("Captain Vex", "The heist")], await SourcesAsync(market));
        Assert.Equal([("Captain Vex", "The pier")], await SourcesAsync(pier));

        await AssignAsync(plot, _npc, isAssigned: false);

        Assert.Equal([("Captain Vex", "The pier")], await SourcesAsync(plot));
        Assert.Empty(await AssignedAsync(market));
    }

    [Fact]
    public async Task AnNpcComesFromAPlotAboveBeforeTheFirstHolderBelowInTheOrderOfTheTree()
    {
        var saga = Seed("The saga", ArticleCategory.Plot);
        var chapter = Below(saga, "A chapter", ArticleCategory.Plot);
        var tenth = Below(chapter, "Scene 10", ArticleCategory.Scene);
        var second = Below(chapter, "Scene 2", ArticleCategory.Scene);
        var place = Below(chapter, "A place", ArticleCategory.Building);
        var inPlace = Below(place, "Scene 1", ArticleCategory.Scene);
        var last = Below(chapter, "Last", ArticleCategory.Scene);
        var first = Below(chapter, "Zenith", ArticleCategory.Plot);
        var inFirst = Below(first, "Scene 99", ArticleCategory.Scene);
        first.MoveTo(0, WorldFactory.CreatedAt);
        last.MoveTo(1, WorldFactory.CreatedAt);

        Article[] weakestFirst = [inPlace, tenth, second, last, inFirst, first, saga, chapter];
        foreach (var holder in weakestFirst)
        {
            await AssignAsync(holder, _npc);

            Assert.Equal(holder.Text().Name, Assert.Single(await AssignedAsync(chapter)).SourceName);
        }
    }

    [Fact]
    public async Task OnlyAssignmentsCountForThePlotAbove()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        var scene = Below(plot, "The pier", ArticleCategory.Scene);
        Write(scene, "They meet Captain Vex at the pier.");
        await FightAsync(scene);

        Assert.Empty(await AssignedAsync(plot));
        Assert.Equal(["The pier"], (await AppearancesAsync()).Articles.Select(article => article.Name));
    }

    [Fact]
    public async Task AnNpcAppearsInEveryPlotAboveItsSceneWithoutBeingAssignedThere()
    {
        var saga = Seed("The saga", ArticleCategory.Plot);
        var chapter = Below(saga, "A chapter", ArticleCategory.Plot);
        var folder = Below(chapter, "Notes", ArticleCategory.General);
        var pier = Below(folder, "The pier", ArticleCategory.Scene);
        Below(chapter, "The market", ArticleCategory.Scene);
        await AssignAsync(pier, _npc);

        var appearances = await AppearancesAsync();

        Assert.Equal(["A chapter", "The pier", "The saga"], appearances.Articles.Select(article => article.Name));
        Assert.Equal([pier.Id.Value], appearances.AssignedArticleIds);

        await AssignAsync(pier, _npc, isAssigned: false);
        Assert.Empty((await AppearancesAsync()).Articles);
    }

    [Fact]
    public async Task PlayersSeeNoNpcsOfAPublishedPlotFromItsScenes()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        var scene = Below(plot, "The pier", ArticleCategory.Scene);
        await AssignAsync(scene, _npc);
        foreach (var article in new[] { plot, scene, _npc })
        {
            article.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        }

        Assert.Single(await AssignedAsync(plot));
        _context.SignedIn = _player;
        Assert.Empty(await AssignedAsync(plot));
    }

    [Fact]
    public async Task ACycleOfParentsEndsTheWalk()
    {
        var saga = Seed("The saga", ArticleCategory.Plot);
        var chapter = Seed("A chapter", ArticleCategory.Plot);
        chapter.ChangeParent(saga, [], WorldFactory.CreatedAt);
        saga.ChangeParent(chapter, [], WorldFactory.CreatedAt);
        await AssignAsync(saga, _npc);

        Assert.Equal("The saga", Assert.Single(await AssignedAsync(chapter)).SourceName);
        Assert.Equal(["A chapter", "The saga"], (await AppearancesAsync()).Articles.Select(article => article.Name));
    }

    [Fact]
    public async Task PlayersSeeNoNpcsOfAPublishedScene()
    {
        var scene = Seed("The pier", ArticleCategory.Scene);
        await AssignAsync(scene, _npc);
        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        scene.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        _context.SignedIn = _player;

        Assert.Empty(await AssignedAsync(scene));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => AssignAsync(scene, _npc, isAssigned: false));
    }

    [Fact]
    public async Task AssignsOnlyNpcsOfTheCampaignButRemovesADeletedOne()
    {
        var scene = Seed("The pier", ArticleCategory.Scene);
        var guild = Seed("Guild", ArticleCategory.Organisation);
        await AssignAsync(scene, _npc);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AssignAsync(scene, guild));
        await Assert.ThrowsAsync<DomainException>(() => AssignAsync(guild, _npc));
        _npc.Delete(WorldFactory.CreatedAt);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AssignAsync(scene, _npc));
        await AssignAsync(scene, _npc, isAssigned: false);

        Assert.Empty(scene.AssignedNpcs.Value);
    }

    [Fact]
    public async Task AnAssignmentIsRepeatedOnTopOfAConcurrentChange()
    {
        var scene = Seed("The pier", ArticleCategory.Scene);
        var abel = Person("Abel");
        _context.Articles.CompetingChange = stored => stored.AssignNpc(abel, WorldFactory.CreatedAt);

        await AssignAsync(scene, _npc);

        Assert.Equal(["Abel", "Captain Vex"], (await AssignedAsync(scene)).Select(npc => npc.Name));
    }

    [Fact]
    public async Task AnNpcAppearsWhereItIsAssignedAndInEverySceneOfAFight()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        var (bridge, cellar) = (Seed("The bridge", ArticleCategory.Scene), Seed("The cellar", ArticleCategory.Scene));
        await AssignAsync(plot, _npc);
        await FightAsync(bridge, cellar);

        var appearances = await AppearancesAsync();

        Assert.Equal(["The bridge", "The cellar", "The heist"], appearances.Articles.Select(article => article.Name));
        Assert.Equal([plot.Id.Value], appearances.AssignedArticleIds);
    }

    private async Task<IEnumerable<(string Name, string Source)>> SourcesAsync(Article holder) =>
        (await AssignedAsync(holder)).Select(npc => (npc.Name, npc.SourceName));

    private Article Below(Article parent, string name, ArticleCategory category)
    {
        var article = Seed(name, category);
        article.ChangeParent(parent, [], WorldFactory.CreatedAt);
        return article;
    }

    private async Task FightAsync(params Article[] scenes)
    {
        var fight = Encounter.Create(
            _campaign.Id, "Deck fight", [.. scenes.Select(scene => scene.Id)], null, WorldFactory.CreatedAt);
        fight.ChangeCombatants(
            [new Combatant(CombatantId.New(), "Vex", CombatantSource.OfNpc(_npc.Id), CombatantSide.Enemy, 1, [])],
            WorldFactory.CreatedAt);
        await _encounters.AddAsync(fight, Token);
    }

    private Article Person(string name) => Seed(name, ArticleCategory.Person);

    private async Task<ArticleResponse> AssignAsync(Article holder, Article npc, bool isAssigned = true) =>
        await new SetArticleNpcCommandHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy, _context.Clock)
            .Handle(new SetArticleNpcCommand(holder.Id, npc.Id, isAssigned), Token);

    private async Task<IReadOnlyList<AssignedNpcResponse>> AssignedAsync(Article holder) =>
        await new ListAssignedNpcsQueryHandler(_context.Articles, _context.Scopes, _context.Policy, _context.Readers)
            .Handle(new ListAssignedNpcsQuery(holder.Id), Token);

    private Article Seed(string name, ArticleCategory category) =>
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, name, category));

    private static void Write(Article article, string content) =>
        article.Update(ContentLanguage.English, article.Text().Name, article.Category, article.Status, null, content, WorldFactory.CreatedAt);

    private void ReferToHiddenGuildAndPort()
    {
        _npc.ChangeRole(ContentLanguage.English, "Captain", WorldFactory.CreatedAt);
        _npc.ReplaceReferences(
            [
                (ArticleReferenceFields.Faction, Seed("Secret Guild", ArticleCategory.Organisation)),
                (ArticleReferenceFields.Location, _context.Articles.Seed(ArticleFactory.InWorld(_world, "Port Lantern"))),
            ],
            WorldFactory.CreatedAt);
    }

    private async Task<Statblock> AddStatblockAsync(CampaignId campaignId)
    {
        var statblock = Statblock.Create(campaignId, "Guard", "{}", null, StateVersions.Current, WorldFactory.CreatedAt);
        await _context.Statblocks.AddAsync(statblock, Token);
        return statblock;
    }

    private async Task<IReadOnlyList<NpcSummaryResponse>> ListAsync() =>
        await new ListCampaignNpcsQueryHandler(
                    _context.Articles,
                    _context.Campaigns,
                    _context.Characters,
                    _context.CharacterAccess,
                    _context.Scopes,
                    _context.Policy,
                    _context.Readers)
            .Handle(new ListCampaignNpcsQuery(_campaign.Id), Token);

    private async Task<(string? Listed, string? Read)> RolesAsync(UserId viewer)
    {
        _context.SignedIn = viewer;
        var read = await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
            .Handle(new GetArticleQuery(_npc.Id), Token);

        return (Assert.Single(await ListAsync()).Role, read!.Role);
    }

    private async Task<ArticleResponse> SetAsync(NpcStatblockData? statblock, Article? article = null) =>
        await new SetNpcStatblockCommandHandler(
                _context.Articles,
                _context.Scopes,
                _context.NpcReferences,
                _context.NpcFightMaximums,
                _context.ArticleResponses,
                _context.Policy,
                _context.Clock)
            .Handle(new SetNpcStatblockCommand((article ?? _npc).Id, statblock), Token);

    private async Task<IReadOnlyList<ArticleSummaryResponse>> UsersOfAsync(Statblock statblock) =>
        await new ListStatblockNpcsQueryHandler(
                _context.Statblocks, _context.Articles, new StatblockAccess(_context.Campaigns), _context.ArticleResponses, _context.Policy)
            .Handle(new ListStatblockNpcsQuery(statblock.Id), Token);

    private async Task<NpcAppearancesResponse> AppearancesAsync() =>
        await new ListNpcAppearancesQueryHandler(_context.Articles, _encounters, _context.Scopes, _context.ArticleResponses, _context.Policy)
            .Handle(new ListNpcAppearancesQuery(_npc.Id, LinkId), Token);
}
