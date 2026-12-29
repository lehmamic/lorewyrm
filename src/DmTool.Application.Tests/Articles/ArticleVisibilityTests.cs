using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.SetArticleStatus;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListCampaignArticles;
using DmTool.Application.Articles.Queries.ListCampaignNpcs;
using DmTool.Application.Articles.Queries.ListSceneTransitions;
using DmTool.Application.Articles.Queries.ListWorldArticles;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.Links.Queries.ListCampaignLinkTargets;
using DmTool.Application.Links.Queries.ListWorldLinkTargets;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;

namespace DmTool.Application.Tests.Articles;

public sealed class ArticleVisibilityTests
{
    private readonly HandlerContext _context = new();
    private readonly UserId _owner = UserId.New();
    private readonly UserId _contributor = UserId.New();
    private readonly UserId _reader = UserId.New();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _playingContributor = UserId.New();
    private readonly World _world;
    private readonly Campaign _campaign;

    public ArticleVisibilityTests()
    {
        var own = WorldFactory.Own(_owner);
        var members = CampaignMembers.StartedBy(_gameMaster)
            .With(_player, CampaignRole.Player)
            .With(_playingContributor, CampaignRole.Player);
        _campaign = _context.Has(CampaignFactory.With(CampaignFactory.Start(own, _gameMaster), members));
        _world = _context.Has(new World(
            own.Id,
            own.Name,
            own.Kind,
            own.Setting,
            own.Description,
            own.SettingNotes,
            own.Appearance,
            WorldMembers.Restore(
                _owner,
                [_contributor, _playingContributor],
                [_reader],
                _campaign.Members.Roles.Keys.Select(user => KeyValuePair.Create(user, _campaign.Id))),
            own.CreatedAt,
            own.UpdatedAt,
            own.DeletedAt));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData("owner", true)]
    [InlineData("contributor", true)]
    [InlineData("playingContributor", true)]
    [InlineData("reader", false)]
    [InlineData("player", false)]
    [InlineData("gameMaster", false)]
    public async Task TheRoleInTheWorldDecidesOnItsArticles(string viewer, bool seesDrafts)
    {
        var hidden = SeedUnpublished(name => ArticleFactory.InWorld(_world, name));
        var shown = Publish(ArticleFactory.InWorld(_world, "Shown", parent: hidden[0], sourceKey: "world/shown"));
        SignIn(viewer);

        await AssertVisibleAsync(shown, hidden, seesDrafts);

        var listed = await new ListWorldArticlesQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
            .Handle(new ListWorldArticlesQuery(_world.Id), Token);
        AssertListed(listed, shown, hidden, seesDrafts);
        var targets = await new ListWorldLinkTargetsQueryHandler(_context.Articles, _context.Scopes, _context.Policy, _context.Readers)
            .Handle(new ListWorldLinkTargetsQuery(_world.Id), Token);
        Assert.Equal(seesDrafts ? hidden.Count + 1 : 1, targets.Count);
        Assert.Contains(targets, target => target.Id == shown.Id.Value);
    }

    [Theory]
    [InlineData("gameMaster", true)]
    [InlineData("player", false)]
    [InlineData("playingContributor", false)]
    public async Task TheRoleInTheCampaignDecidesOnItsArticles(string viewer, bool seesDrafts)
    {
        var hidden = SeedUnpublished(name => ArticleFactory.InCampaign(_campaign, name));
        var shown = Publish(ArticleFactory.InCampaign(_campaign, "Shown", parent: hidden[0], sourceKey: "doc:shown"));
        SignIn(viewer);

        await AssertVisibleAsync(shown, hidden, seesDrafts);

        AssertListed(await ListCampaignAsync(), shown, hidden, seesDrafts);
    }

    [Theory]
    [InlineData("owner")]
    [InlineData("contributor")]
    [InlineData("reader")]
    public async Task APublishedCampaignArticleStaysInTheCampaign(string viewer)
    {
        var shown = Publish(ArticleFactory.InCampaign(_campaign, "Shown"));
        SignIn(viewer);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(shown));
        await Assert.ThrowsAsync<ResourceNotFoundException>(ListCampaignAsync);
    }

    public static TheoryData<ArticleCategory> Categories => [.. Enum.GetValues<ArticleCategory>()];

    [Theory]
    [MemberData(nameof(Categories))]
    public async Task APlayerSeesPublishedArticlesOfEveryCategory(ArticleCategory category)
    {
        var shown = Publish(ArticleFactory.InCampaign(_campaign, "Shown", category));
        var hidden = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Hidden", category));
        var ready = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Ready", category));
        ready.ChangeStatus(ArticleStatus.Ready, WorldFactory.CreatedAt);
        _context.SignedIn = _player;

        Assert.Equal("Shown", (await GetAsync(shown)).Name);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(hidden));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(ready));
        Assert.Equal("Shown", Assert.Single(await ListCampaignAsync()).Name);
    }

    [Theory]
    [InlineData("player", new[] { "Campaign shown", "World shown" })]
    [InlineData("playingContributor", new[] { "Campaign shown", "World hidden", "World ready", "World shown" })]
    [InlineData("gameMaster", new[] { "Campaign hidden", "Campaign ready", "Campaign shown", "World shown" })]
    public async Task LinkTargetsOfACampaignFollowBothRoles(string viewer, string[] expected)
    {
        Publish(ArticleFactory.InCampaign(_campaign, "Campaign shown"));
        Publish(ArticleFactory.InWorld(_world, "World shown"));
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Campaign hidden"));
        _context.Articles.Seed(ArticleFactory.InWorld(_world, "World hidden"));
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Campaign ready"))
            .ChangeStatus(ArticleStatus.Ready, WorldFactory.CreatedAt);
        _context.Articles.Seed(ArticleFactory.InWorld(_world, "World ready"))
            .ChangeStatus(ArticleStatus.Ready, WorldFactory.CreatedAt);
        SignIn(viewer);

        var targets = await new ListCampaignLinkTargetsQueryHandler(
                _context.Campaigns,
                _context.Articles,
                _context.Characters,
                _context.Statblocks,
                _context.Scopes,
                _context.CharacterAccess,
                _context.Policy,
                _context.Readers)
            .Handle(new ListCampaignLinkTargetsQuery(_campaign.Id), Token);

        Assert.Equal(expected, targets.Select(target => target.Name).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task ReferencesAndNamesOfUnpublishedArticlesAreLeftOut()
    {
        var guild = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Guild", ArticleCategory.Organisation));
        var town = _context.Articles.Seed(ArticleFactory.InWorld(_world, "Port Lantern"));
        guild.ChangeStatus(ArticleStatus.Ready, WorldFactory.CreatedAt);
        town.ChangeStatus(ArticleStatus.Ready, WorldFactory.CreatedAt);
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Hidden spy", ArticleCategory.Person))
            .ChangeStatus(ArticleStatus.Ready, WorldFactory.CreatedAt);
        var npc = Publish(ArticleFactory.InCampaign(_campaign, "Vex", ArticleCategory.Person));
        npc.ReplaceReferences(
            [(ArticleReferenceFields.Faction, guild), (ArticleReferenceFields.Location, town)], WorldFactory.CreatedAt);

        Assert.Equal((0, null, null), await SeenAsync(_player));
        Assert.Equal((1, "Guild", null), await SeenAsync(_gameMaster));

        guild.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        town.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        Assert.Equal((2, "Guild", "Port Lantern"), await SeenAsync(_player));

        async Task<(int References, string? Faction, string? Location)> SeenAsync(UserId viewer)
        {
            _context.SignedIn = viewer;
            var summary = Assert.Single(
                await new ListCampaignNpcsQueryHandler(
                    _context.Articles,
                    _context.Campaigns,
                    _context.Characters,
                    _context.CharacterAccess,
                    _context.Scopes,
                    _context.Policy,
                    _context.Readers)
                    .Handle(new ListCampaignNpcsQuery(_campaign.Id), Token),
                listed => listed.Id == npc.Id.Value);
            return ((await GetAsync(npc)).References.Count, summary.Faction, summary.Location);
        }
    }

    [Fact]
    public async Task APlayerNeverListsAReadyNpc()
    {
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Vex", ArticleCategory.Person))
            .ChangeStatus(ArticleStatus.Ready, WorldFactory.CreatedAt);
        var handler = new ListCampaignNpcsQueryHandler(
                    _context.Articles,
                    _context.Campaigns,
                    _context.Characters,
                    _context.CharacterAccess,
                    _context.Scopes,
                    _context.Policy,
                    _context.Readers);

        _context.SignedIn = _player;
        Assert.Empty(await handler.Handle(new ListCampaignNpcsQuery(_campaign.Id), Token));

        _context.SignedIn = _gameMaster;
        Assert.Single(await handler.Handle(new ListCampaignNpcsQuery(_campaign.Id), Token));
    }

    [Fact]
    public async Task APlayerNeverSeesWhereASceneLeads()
    {
        var road = Publish(ArticleFactory.InCampaign(_campaign, "Road", ArticleCategory.Scene));
        var camp = Publish(ArticleFactory.InCampaign(_campaign, "Camp", ArticleCategory.Scene));
        road.ReplaceTransitions([(camp, "if the guard is bribed")], [], WorldFactory.CreatedAt);

        _context.SignedIn = _gameMaster;
        Assert.Single((await GetAsync(road)).Transitions);

        _context.SignedIn = _player;
        Assert.Empty((await GetAsync(road)).Transitions);
        Assert.Empty(await new ListSceneTransitionsQueryHandler(_context.Articles, _context.Campaigns, _context.Policy)
            .Handle(new ListSceneTransitionsQuery(_campaign.Id), Token));
    }

    [Fact]
    public async Task OnlyEditorsChangeTheStatus()
    {
        var worldArticle = Publish(ArticleFactory.InWorld(_world));
        var plot = Publish(ArticleFactory.InCampaign(_campaign));

        foreach (var viewer in new[] { _reader, _player, _gameMaster })
        {
            _context.SignedIn = viewer;
            await Assert.ThrowsAsync<AccessDeniedException>(() => SetStatusAsync(worldArticle, ArticleStatus.Draft));
        }

        _context.SignedIn = _player;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => SetStatusAsync(plot, ArticleStatus.Draft));
        Assert.True(worldArticle.IsPublished && plot.IsPublished);

        _context.SignedIn = _contributor;
        Assert.Equal(ArticleStatus.Stub, (await SetStatusAsync(worldArticle, ArticleStatus.Stub)).Status);
        _context.SignedIn = _gameMaster;
        Assert.Equal(ArticleStatus.Outdated, (await SetStatusAsync(plot, ArticleStatus.Outdated)).Status);
        Assert.True((await SetStatusAsync(plot, ArticleStatus.Published)).IsReleased);
    }

    [Fact]
    public async Task WithdrawingAReleaseChangesOnlyAPublishedArticle()
    {
        var plot = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign));
        plot.ChangeStatus(ArticleStatus.Stub, WorldFactory.CreatedAt);
        _context.SignedIn = _gameMaster;

        Assert.Equal(ArticleStatus.Stub, (await ReleaseAsync(false)).Status);
        Assert.Equal(ArticleStatus.Published, (await ReleaseAsync(true)).Status);
        Assert.Equal(ArticleStatus.Ready, (await ReleaseAsync(false)).Status);
        Assert.False(plot.IsPublished);

        async Task<ArticleResponse> ReleaseAsync(bool isReleased) =>
            await SendAsync(SetArticleStatusCommand.ForRelease(plot.Id, isReleased));
    }

    [Fact]
    public async Task AGameMasterWhoReadsTheWorldKeepsReferencesToItsDraftsButAddsNone()
    {
        var town = _context.Articles.Seed(ArticleFactory.InWorld(_world, "Port Lantern"));
        var guild = _context.Articles.Seed(ArticleFactory.InWorld(_world, "Guild", ArticleCategory.Organisation));
        var npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Vex", ArticleCategory.Person));
        npc.ReplaceReferences([(ArticleReferenceFields.Location, town)], WorldFactory.CreatedAt);
        _context.SignedIn = _gameMaster;

        Assert.Empty((await SaveAsync([])).References);
        Assert.Equal(town.Id, Assert.Single(npc.References).Target);

        await SaveAsync([new(ArticleReferenceFields.Location, town.Id)]);
        Assert.Equal(town.Id, Assert.Single(npc.References).Target);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() =>
            SaveAsync([new(ArticleReferenceFields.Faction, guild.Id)]));

        guild.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        Assert.Equal("Guild", Assert.Single((await SaveAsync([new(ArticleReferenceFields.Faction, guild.Id)])).References).Target.Name);
        Assert.Equal(2, npc.References.Count);

        async Task<ArticleResponse> SaveAsync(IReadOnlyList<ArticleReferenceData> references) =>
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
                    new UpdateArticleCommand(npc.Id, npc.Text().Name, npc.Category, null, null, null, null, references), Token);
    }

    private static void AssertListed(
        IReadOnlyList<ArticleSummaryResponse> listed, Article shown, IReadOnlyList<Article> hidden, bool seesDrafts)
    {
        Assert.Equal(seesDrafts ? hidden.Count + 1 : 1, listed.Count);
        var summary = listed.Single(article => article.Id == shown.Id.Value);
        Assert.Equal(seesDrafts ? hidden[0].Id.Value : null, summary.ParentId);
        Assert.Equal(seesDrafts ? shown.SourceKey : null, summary.SourceKey);
    }

    private async Task AssertVisibleAsync(Article shown, IReadOnlyList<Article> hidden, bool seesDrafts)
    {
        var read = await GetAsync(shown);
        Assert.Equal(seesDrafts ? hidden[0].Id.Value : null, read.ParentId);
        Assert.Equal(seesDrafts ? shown.SourceKey : null, read.SourceKey);
        Assert.Equal(seesDrafts, read.ViewerCanEdit);

        foreach (var article in hidden)
        {
            if (seesDrafts)
            {
                Assert.Equal(article.Id.Value, (await GetAsync(article)).Id);
            }
            else
            {
                await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(article));
            }
        }
    }

    private List<Article> SeedUnpublished(Func<string, Article> create) =>
    [
        .. new[] { ArticleStatus.Draft, ArticleStatus.Stub, ArticleStatus.Outdated, ArticleStatus.Ready }.Select(status =>
        {
            var article = _context.Articles.Seed(create($"Hidden {status}"));
            article.ChangeStatus(status, WorldFactory.CreatedAt);
            return article;
        }),
    ];

    private Article Publish(Article article)
    {
        article.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        return _context.Articles.Seed(article);
    }

    private void SignIn(string viewer) =>
        _context.SignedIn = viewer switch
        {
            "owner" => _owner,
            "contributor" => _contributor,
            "playingContributor" => _playingContributor,
            "reader" => _reader,
            "player" => _player,
            "gameMaster" => _gameMaster,
            _ => throw new ArgumentOutOfRangeException(nameof(viewer), viewer, null),
        };

    private async Task<ArticleResponse> GetAsync(Article article) =>
        await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
            .Handle(new GetArticleQuery(article.Id), Token);

    private async Task<IReadOnlyList<ArticleSummaryResponse>> ListCampaignAsync() =>
        await new ListCampaignArticlesQueryHandler(_context.Articles, _context.Campaigns, _context.ArticleResponses, _context.Policy)
            .Handle(new ListCampaignArticlesQuery(_campaign.Id), Token);

    private Task<ArticleResponse> SetStatusAsync(Article article, ArticleStatus status) =>
        SendAsync(new SetArticleStatusCommand(article.Id, status));

    private async Task<ArticleResponse> SendAsync(SetArticleStatusCommand command) =>
        await new SetArticleStatusCommandHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy, _context.Clock)
            .Handle(command, Token);
}
