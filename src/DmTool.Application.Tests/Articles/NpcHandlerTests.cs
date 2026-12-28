using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.SetArticleStatus;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListCampaignArticles;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Articles;

public sealed class NpcHandlerTests : IAsyncLifetime
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";
    private const string TwigSpear = "mausritter:item:twig-spear";

    private const string StatblockPack =
        """{ "entries": [], "statblock": { "entryTypes": ["monster"], "fields": [] } }""";

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly World _world;
    private readonly Campaign _campaign;
    private readonly Article _npc;

    public NpcHandlerTests()
    {
        _world = _context.Has(WorldFactory.Own(_gameMaster));
        var members = CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player);
        _campaign = _context.Has(CampaignFactory.With(CampaignFactory.Start(_world, _gameMaster), members));
        _context.Has(Plugin("1.0.0", pack: StatblockPack));
        _context.SignedIn = _gameMaster;
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        _npc = _context.Articles.Seed(
            ArticleFactory.InCampaign(_campaign, "Captain Vex", ArticleCategory.Person, sourceKey: "npc:vex"));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        var import = new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns);
        foreach (var name in new[] { SampleContentPack.Dnd, SampleContentPack.Mausritter })
        {
            var sample = SampleContentPack.Load(name);
            await import.Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        }
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task AGameMasterSeesEverything()
    {
        await SaveAsync(FullDetails());

        var npc = (await GetAsync()).Npc!;

        Assert.Equal(("Scarred", "Works for the crown"), (npc.Appearance, npc.Secret));
        Assert.Equal(("Gold", "Friends", "Is a ghost"), (npc.Motivation, npc.Relationships, npc.Rumours));
        Assert.Equal(CaveToad, npc.Statblock?.EntryId);
        Assert.Equal([new LootItemResponse(CaveToad, null), new LootItemResponse(null, "2d6 gold")], npc.Loot);
    }

    [Fact]
    public async Task APlayerSeesAPublishedNpcWithoutItsSecrets()
    {
        await SaveAsync(FullDetails());
        await ReleaseAsync(true);

        _context.SignedIn = _player;
        var article = await GetAsync();

        Assert.True(article.IsReleased);
        Assert.False(article.ViewerCanEdit);
        Assert.Null(article.SourceKey);
        Assert.Equal(("Scarred", "Born at sea"), (article.Npc!.Appearance, article.Npc.Background));
        Assert.Null(article.Npc.Motivation);
        Assert.Null(article.Npc.Relationships);
        Assert.Null(article.Npc.Rumours);
        Assert.Null(article.Npc.Secret);
        Assert.Null(article.Npc.Statblock);
        Assert.Null(article.Npc.Loot);
        var summary = Assert.Single(await ListAsync());
        Assert.Equal(_npc.Id.Value, summary.Id);
        Assert.Null(summary.SourceKey);
    }

    [Fact]
    public async Task AnUnpublishedNpcIsNotFoundForAPlayer()
    {
        await ReleaseAsync(true);
        await ReleaseAsync(false);

        _context.SignedIn = _player;

        await Assert.ThrowsAsync<ResourceNotFoundException>(GetAsync);
        Assert.Empty(await ListAsync());
    }

    [Fact]
    public async Task StrangersSeeNoPublishedNpc()
    {
        await ReleaseAsync(true);
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(GetAsync);
        await Assert.ThrowsAsync<ResourceNotFoundException>(ListAsync);
    }

    [Fact]
    public async Task APlayerNeitherChangesNorPublishes()
    {
        await ReleaseAsync(true);
        _context.SignedIn = _player;

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => SaveAsync(FullDetails()));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ReleaseAsync(false));
        Assert.True(_npc.IsPublished);
    }

    [Fact]
    public async Task APlayerSeesOnlyReferencesAndParentsTheyMayOpen()
    {
        var faction = _context.Articles.Seed(
            ArticleFactory.InCampaign(_campaign, "Secret Guild", ArticleCategory.Organisation));
        var town = _context.Articles.Seed(ArticleFactory.InWorld(_world, "Port Lantern"));
        var plot = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "The betrayal"));
        ArticleReferenceData[] references =
        [
            new(ArticleReferenceFields.Faction, faction.Id), new(ArticleReferenceFields.Location, town.Id),
        ];
        var saved = await SaveAsync(null, references, plot.Id);
        await ReleaseAsync(true);
        Assert.Equal((2, plot.Id.Value), (saved.References.Count, saved.ParentId));

        _context.SignedIn = _player;
        var article = await GetAsync();

        Assert.Empty(article.References);
        Assert.Null(article.ParentId);
        Assert.Null(Assert.Single(await ListAsync()).ParentId);
    }

    [Fact]
    public async Task APlayerWhoMayReadTheWorldSeesItsReferences()
    {
        var town = _context.Articles.Seed(ArticleFactory.InWorld(_world, "Port Lantern", sourceKey: "world/port"));
        await SaveAsync(null, [new(ArticleReferenceFields.Location, town.Id)]);
        await ReleaseAsync(true);
        _context.Has(new World(
            _world.Id,
            _world.Name,
            _world.Kind,
            _world.Setting,
            _world.Description,
            _world.SettingNotes,
            _world.Appearance,
            _world.Members.With(_player, WorldRole.Contributor),
            _world.CreatedAt,
            _world.UpdatedAt,
            _world.DeletedAt));

        _context.SignedIn = _player;
        var reference = Assert.Single((await GetAsync()).References);

        Assert.Equal(("Port Lantern", null), (reference.Target.Name, reference.Target.SourceKey));
    }

    [Fact]
    public async Task AParentThatIsPublishedStaysVisible()
    {
        var captain = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Admiral", ArticleCategory.Person));
        captain.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        await SaveAsync(null, parentId: captain.Id);
        await ReleaseAsync(true);

        _context.SignedIn = _player;

        Assert.Equal(captain.Id.Value, (await GetAsync()).ParentId);
        Assert.Contains(await ListAsync(), summary => summary.ParentId == captain.Id.Value);
    }

    [Fact]
    public async Task SavingWithoutDetailsKeepsThem()
    {
        await SaveAsync(FullDetails());

        var saved = await SaveAsync(null);

        Assert.Equal("Works for the crown", saved.Npc?.Secret);
        Assert.Equal(("Gold", "Friends", "Is a ghost"), (saved.Npc?.Motivation, saved.Npc?.Relationships, saved.Npc?.Rumours));
    }

    [Fact]
    public async Task KeepsReferencesWhoseBookWasLockedAgainButRefusesNewOnes()
    {
        await SaveAsync(FullDetails());
        _context.SourceAccess.UnlockedBooks.Clear();

        var saved = await SaveAsync(FullDetails() with { Appearance = "Bald" });
        Assert.Equal(("Bald", CaveToad), (saved.Npc?.Appearance, saved.Npc?.Statblock?.EntryId));

        await SaveAsync(new NpcDetailsData());
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() =>
            SaveAsync(new NpcDetailsData(Statblock: new NpcStatblockData(CaveToad))));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() =>
            SaveAsync(new NpcDetailsData(Loot: [new LootItemData(CaveToad)])));
    }

    [Fact]
    public async Task AnOwnStatblockHasToBelongToTheCampaignAndStaysWhenItIsDeleted()
    {
        var own = await AddStatblockAsync(_campaign.Id);
        var foreign = await AddStatblockAsync(CampaignId.New());

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => SaveAsync(WithStatblock(foreign.Id)));
        await SaveAsync(WithStatblock(own.Id));
        own.Delete(WorldFactory.CreatedAt);

        Assert.Equal(own.Id.Value, (await SaveAsync(WithStatblock(own.Id))).Npc?.Statblock?.StatblockId);
    }

    [Theory]
    [InlineData("dnd-2024:monster:unknown", typeof(ReferenceNotFoundException))]
    [InlineData("toad", typeof(InvalidInputException))]
    [InlineData(TwigSpear, typeof(InvalidInputException))]
    public async Task RefusesUnknownAndForeignEntries(string entryId, Type exception)
    {
        await Assert.ThrowsAsync(exception, () => SaveAsync(new NpcDetailsData(Statblock: new NpcStatblockData(entryId))));
        await Assert.ThrowsAsync(exception, () => SaveAsync(new NpcDetailsData(Loot: [new LootItemData(entryId)])));
    }

    [Fact]
    public async Task AStatblockAndALootItemAreExactlyOneThing()
    {
        var own = await AddStatblockAsync(_campaign.Id);

        await Assert.ThrowsAsync<InvalidInputException>(() =>
            SaveAsync(new NpcDetailsData(Statblock: new NpcStatblockData(CaveToad, own.Id))));
        await Assert.ThrowsAsync<InvalidInputException>(() =>
            SaveAsync(new NpcDetailsData(Statblock: new NpcStatblockData())));
        await Assert.ThrowsAsync<InvalidInputException>(() =>
            SaveAsync(new NpcDetailsData(Loot: [new LootItemData(CaveToad, "Toad")])));
        await Assert.ThrowsAsync<InvalidInputException>(() => SaveAsync(new NpcDetailsData(Loot: [new LootItemData()])));
    }

    [Fact]
    public async Task TheLootOfAnNpcHasNoCarriers()
    {
        await Assert.ThrowsAsync<InvalidInputException>(() =>
            SaveAsync(new NpcDetailsData(Loot: [new LootItemData(Text: "Gold", Carriers: 1)])));

        var saved = await SaveAsync(new NpcDetailsData(Loot: [new LootItemData(Text: "Gold", Carriers: 0)]));
        Assert.Null(Assert.Single(saved.Npc!.Loot!).Carriers);
    }

    [Fact]
    public async Task OnlyAPersonTakesDetails()
    {
        var plot = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign));

        await Assert.ThrowsAsync<DomainException>(() => SaveAsync(new NpcDetailsData(), article: plot));
        Assert.Null((await SaveAsync(null, article: plot)).Npc);
    }

    private static NpcDetailsData FullDetails() =>
        new(
            "Scarred",
            "Born at sea",
            "Gold",
            "Friends",
            "Is a ghost",
            "Works for the crown",
            new NpcStatblockData(CaveToad),
            [new LootItemData(CaveToad), new LootItemData(Text: "2d6 gold")]);

    private static NpcDetailsData WithStatblock(StatblockId id) => new(Statblock: new NpcStatblockData(StatblockId: id));

    private async Task<Statblock> AddStatblockAsync(CampaignId campaignId)
    {
        var statblock = Statblock.Create(campaignId, "Guard", "{}", null, StateVersions.Current, WorldFactory.CreatedAt);
        await _context.Statblocks.AddAsync(statblock, Token);
        return statblock;
    }

    private async Task<ArticleResponse> SaveAsync(
        NpcDetailsData? npc,
        IReadOnlyList<ArticleReferenceData>? references = null,
        ArticleId? parentId = null,
        Article? article = null)
    {
        var target = article ?? _npc;
        return await new UpdateArticleCommandHandler(
                _context.Articles, _context.Scopes, _context.NpcReferences, _context.Policy, _context.Clock)
            .Handle(
                new UpdateArticleCommand(
                    target.Id, target.Name, target.Category, target.Status, null, null, parentId, references ?? [], null, npc),
                Token);
    }

    private async Task<ArticleResponse> ReleaseAsync(bool isReleased) =>
        await new SetArticleStatusCommandHandler(_context.Articles, _context.Scopes, _context.Policy, _context.Clock)
            .Handle(SetArticleStatusCommand.ForRelease(_npc.Id, isReleased), Token);

    private async Task<ArticleResponse> GetAsync() =>
        await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.Policy)
            .Handle(new GetArticleQuery(_npc.Id), Token);

    private async Task<IReadOnlyList<ArticleSummaryResponse>> ListAsync() =>
        await new ListCampaignArticlesQueryHandler(_context.Articles, _context.Campaigns, _context.Policy)
            .Handle(new ListCampaignArticlesQuery(_campaign.Id), Token);
}
