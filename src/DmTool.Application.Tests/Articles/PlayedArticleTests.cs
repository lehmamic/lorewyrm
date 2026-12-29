using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.SetArticlePlayed;
using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListCampaignArticles;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Testing;

namespace DmTool.Application.Tests.Articles;

public sealed class PlayedArticleTests
{
    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster;
    private readonly UserId _player = UserId.New();
    private readonly Campaign _campaign;

    public PlayedArticleTests()
    {
        _gameMaster = _context.SignedIn;
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player)));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheGameMasterMarksAndUnmarks()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        Assert.Equal((false, null), Played(await GetAsync(plot.Id)));

        var marked = await SetAsync(plot.Id, true);

        Assert.Equal((true, _context.Clock.GetCurrentInstant()), Played(marked));
        Assert.Null(marked.UpdatedAt);
        Assert.Equal((false, null), Played(await SetAsync(plot.Id, false)));
    }

    [Fact]
    public async Task OnlyPlotsAndScenesOfACampaignCanBeMarked()
    {
        var person = Seed("Vex", ArticleCategory.Person);
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        var wikiPlot = _context.Articles.Seed(ArticleFactory.InWorld(world, "Old war", ArticleCategory.Plot));

        await Assert.ThrowsAsync<DomainException>(() => SetAsync(person.Id, true));
        await Assert.ThrowsAsync<DomainException>(() => SetAsync(wikiPlot.Id, true));
        Assert.Equal((null, null), Played(await GetAsync(person.Id)));
    }

    [Fact]
    public async Task PlayersNeitherSeeNorSetTheMark()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        var scene = Seed("Tavern", ArticleCategory.Scene);
        plot.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        scene.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        await SetAsync(plot.Id, true);
        _context.SignedIn = _player;

        Assert.Equal((null, null), Played(await GetAsync(plot.Id)));
        Assert.All(await ListAsync(), summary => Assert.Equal((null, null), (summary.IsPlayed, summary.PlayedAt)));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => SetAsync(plot.Id, false));
        Assert.True(plot.Played.Value.IsPlayed);
    }

    [Fact]
    public async Task TransitionsCarryTheMarkForTheGameMasterOnly()
    {
        var plot = Seed("The heist", ArticleCategory.Plot);
        var scene = Seed("Tavern", ArticleCategory.Scene);
        var next = Seed("Crypt", ArticleCategory.Scene);
        scene.ReplaceTransitions([(next, null)], [], WorldFactory.CreatedAt);
        await SetAsync(next.Id, true);
        scene.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);

        var transition = Assert.Single((await GetAsync(scene.Id)).Transitions);

        Assert.True(transition.Target.IsPlayed);
        Assert.False((await ListAsync()).Single(summary => summary.Id == plot.Id.Value).IsPlayed);
        _context.SignedIn = _player;
        Assert.Empty((await GetAsync(scene.Id)).Transitions);
    }

    private static (bool?, NodaTime.Instant?) Played(ArticleResponse article) => (article.IsPlayed, article.PlayedAt);

    private Article Seed(string name, ArticleCategory category) =>
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, name, category));

    private async Task<ArticleResponse> SetAsync(ArticleId id, bool isPlayed) =>
        await new SetArticlePlayedCommandHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy, _context.Clock)
            .Handle(new SetArticlePlayedCommand(id, isPlayed), Token);

    private async Task<ArticleResponse> GetAsync(ArticleId id) =>
        await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
            .Handle(new GetArticleQuery(id), Token);

    private async Task<IReadOnlyList<ArticleSummaryResponse>> ListAsync() =>
        await new ListCampaignArticlesQueryHandler(_context.Articles, _context.Campaigns, _context.ArticleResponses, _context.Policy)
            .Handle(new ListCampaignArticlesQuery(_campaign.Id), Token);
}
