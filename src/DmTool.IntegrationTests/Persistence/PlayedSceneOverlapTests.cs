using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Testing;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class PlayedSceneOverlapTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    // Finer than MongoDB stores it, like the clock of the server.
    private static readonly Instant First = WorldFactory.CreatedAt + Duration.FromNanoseconds(1_234_567);
    private static readonly Instant Second = First + Duration.FromMinutes(5);

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly ArticleScope _scope = ArticleScope.OfCampaign(WorldId.New(), CampaignId.New());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MongoArticleRepository Articles => new(_database);

    private MongoSessionRepository Sessions => new(_database);

    [Fact]
    public async Task PlayingMarksTheSceneAndReopeningTakesItBack()
    {
        var (session, scene) = await PlannedAsync();

        await PlayAsync(session, First);
        Assert.Equal((await Sessions.FindByIdAsync(session, Token))!.PlayedAt, await PlayedAtAsync(scene));

        await ReopenAsync(session);
        Assert.Null(await PlayedAtAsync(scene));
    }

    [Fact]
    public async Task ReopeningWhileTheMarksAreStillBeingSavedLeavesTheSceneUnmarked()
    {
        var (session, scene) = await PlannedAsync();

        await PlayAsync(session, First, () => ReopenAsync(session));

        Assert.Null(await PlayedAtAsync(scene));
    }

    [Fact]
    public async Task PlayingAgainWhileTheReopeningIsStillBeingSavedKeepsTheSceneMarked()
    {
        var (session, scene) = await PlannedAsync();
        await PlayAsync(session, First);

        await ReopenAsync(session, () => PlayAsync(session, Second));

        var playedAt = (await Sessions.FindByIdAsync(session, Token))!.PlayedAt;
        Assert.NotNull(playedAt);
        Assert.Equal(playedAt, await PlayedAtAsync(scene));
    }

    private async Task<(SessionId Session, ArticleId Scene)> PlannedAsync()
    {
        var scene = Article.Create(ContentLanguage.English, _scope, "Tavern", ArticleCategory.Scene, null, null, First);
        await Articles.AddAsync(scene, Token);
        var session = Session.Create(_scope.CampaignId!.Value, "Session", new LocalDateTime(2026, 12, 4, 19, 0), First);
        session.ChangePath([new SessionPathStep(SessionPathStepId.New(), scene.Id, null, First)], First);
        await Sessions.AddAsync(session, Token);

        return (session.Id, scene.Id);
    }

    private async Task PlayAsync(SessionId id, Instant now, Func<Task>? overlap = null)
    {
        var session = (await Sessions.FindByIdAsync(id, Token))!;
        var before = PlayedPath.Of(session);
        session.MarkPlayed(now);
        await SaveAsync(before, session, overlap);
    }

    private async Task ReopenAsync(SessionId id, Func<Task>? overlap = null)
    {
        var session = (await Sessions.FindByIdAsync(id, Token))!;
        var before = PlayedPath.Of(session);
        session.ReopenPlayed(Second);
        await SaveAsync(before, session, overlap);
    }

    private async Task SaveAsync(PlayedPath before, Session session, Func<Task>? overlap)
    {
        await Sessions.UpdateAsync(session, Token);
        await new PlayedScenes(new OverlappedArticles(Articles) { BeforeUpdate = overlap }, Sessions)
            .SettleAsync(before, session, Token);
    }

    private async Task<Instant?> PlayedAtAsync(ArticleId id) =>
        (await Articles.FindByIdAsync(id, Token))!.Played.Value.PlayedAt;

    private sealed class OverlappedArticles(IArticleRepository articles) : IArticleRepository
    {
        public Func<Task>? BeforeUpdate { get; set; }

        public Task<Article?> FindByIdAsync(ArticleId id, CancellationToken cancellationToken) =>
            articles.FindByIdAsync(id, cancellationToken);

        public Task<IReadOnlyList<Article>> ListByScopeAsync(ArticleScope scope, CancellationToken cancellationToken) =>
            articles.ListByScopeAsync(scope, cancellationToken);

        public Task<IReadOnlyList<Article>> ListOutlinesByScopeAsync(ArticleScope scope, CancellationToken cancellationToken) =>
            articles.ListOutlinesByScopeAsync(scope, cancellationToken);

        public Task<IReadOnlyList<Article>> ListByIdsAsync(
            IReadOnlyCollection<ArticleId> ids, CancellationToken cancellationToken) =>
            articles.ListByIdsAsync(ids, cancellationToken);

        public Task AddAsync(Article article, CancellationToken cancellationToken) =>
            articles.AddAsync(article, cancellationToken);

        public async Task UpdateAsync(Article article, CancellationToken cancellationToken)
        {
            if (BeforeUpdate is { } overlap)
            {
                BeforeUpdate = null;
                await overlap();
            }

            await articles.UpdateAsync(article, cancellationToken);
        }

        public Task UpdateOrdersAsync(
            IReadOnlyList<Article> ordered, Instant now, CancellationToken cancellationToken) =>
            articles.UpdateOrdersAsync(ordered, now, cancellationToken);
    }
}
