using DmTool.Application.Articles;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class ArticlePlayedMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly ArticleScope _scope = ArticleScope.OfCampaign(WorldId.New(), CampaignId.New());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MongoArticleRepository Articles => new(_database);

    private MongoSessionRepository Sessions => new(_database);

    private CampaignId Campaign => _scope.CampaignId!.Value;

    [Fact]
    public async Task MarksTheScenesOfPlayedSessionsWithTheLatestOne()
    {
        var (shared, planned, never, deletedSession) =
            (await AddFormerAsync(), await AddFormerAsync(), await AddFormerAsync(), await AddFormerAsync());
        var later = Now + Duration.FromDays(7);
        await AddSessionAsync(Now, shared);
        await AddSessionAsync(later, shared);
        await AddSessionAsync(null, planned);
        var gone = await AddSessionAsync(Now, deletedSession);
        gone.Delete(later);
        await Sessions.UpdateAsync(gone, Token);

        await MigrateAsync();

        Assert.Equal(later, await PlayedAtAsync(shared));
        Assert.Null(await PlayedAtAsync(planned));
        Assert.Null(await PlayedAtAsync(never));
        Assert.Null(await PlayedAtAsync(deletedSession));
        var migrated = (await Articles.FindByIdAsync(shared, Token))!;
        Assert.Equal((1L, null), (migrated.Version, migrated.UpdatedAt));
    }

    [Fact]
    public async Task MarksTheStartSceneWhenNoOtherWasEntered()
    {
        var id = await AddFormerAsync();
        var session = Session.Create(Campaign, "Session", new LocalDateTime(2026, 12, 4, 19, 0), Now);
        session.ChangeScenes(id, [], Now);
        session.MarkPlayed(Now);
        await Sessions.AddAsync(session, Token);

        await MigrateAsync();

        Assert.Equal(Now, await PlayedAtAsync(id));
    }

    [Fact]
    public async Task ASecondRunKeepsAMarkRemovedByHand()
    {
        var id = await AddFormerAsync();
        await AddSessionAsync(Now, id);
        await MigrateAsync();
        var scene = (await Articles.FindByIdAsync(id, Token))!;
        Assert.True(scene.Played.Value.IsPlayed);
        scene.MarkUnplayed();
        await Articles.UpdateAsync(scene, Token);

        await MigrateAsync();

        Assert.Null(await PlayedAtAsync(id));
    }

    [Fact]
    public async Task ASecondRunMarksNothingThatAnOlderServerSavedWithoutTheField()
    {
        var id = await AddFormerAsync();
        await AddSessionAsync(Now, id);
        await MigrateAsync();
        await _database.GetCollection<BsonDocument>(ArticleDocument.CollectionName).UpdateManyAsync(
            Builders<BsonDocument>.Filter.Empty,
            Builders<BsonDocument>.Update.Unset("playedAt"),
            cancellationToken: Token);

        await MigrateAsync();

        Assert.Null(await PlayedAtAsync(id));
    }

    [Theory]
    [InlineData(1, 1)]
    [InlineData(30, 10)]
    public async Task ASessionPlayedBeforeItStoredWhenCanStillBeReopened(int dateInDays, int expectedInDays)
    {
        var id = await AddFormerAsync();
        var date = (Now + Duration.FromDays(dateInDays)).InUtc().LocalDateTime;
        var saved = Now + Duration.FromDays(10);
        var session = Session.Create(Campaign, "Old", date, Now);
        session.ChangePath([Step(id)], Now);
        session.MarkPlayed(saved);
        await Sessions.AddAsync(session, Token);
        await _database.GetCollection<BsonDocument>(SessionDocument.CollectionName).UpdateManyAsync(
            Builders<BsonDocument>.Filter.Empty,
            Builders<BsonDocument>.Update.Unset("playedAt"),
            cancellationToken: Token);

        await MigrateAsync();

        var migrated = (await Sessions.FindByIdAsync(session.Id, Token))!;
        var expected = Now + Duration.FromDays(expectedInDays);
        Assert.Equal((expected, expected), (migrated.PlayedAt, await PlayedAtAsync(id)));

        var before = PlayedPath.Of(migrated);
        migrated.ReopenPlayed(saved);
        await Sessions.UpdateAsync(migrated, Token);
        await new PlayedScenes(Articles, Sessions).SettleAsync(before, migrated, Token);

        Assert.Null(await PlayedAtAsync(id));
    }

    [Fact]
    public async Task TheTimeIsStoredEquallyInTheSessionAndTheScene()
    {
        var playedAt = Now + Duration.FromNanoseconds(1_234_567);
        var scene = Article.Create(ContentLanguage.English, _scope, "Tavern", ArticleCategory.Scene, null, null, Now);
        scene.MarkPlayed(playedAt);
        await Articles.AddAsync(scene, Token);
        var session = await AddSessionAsync(playedAt, scene.Id);

        var stored = (await Sessions.FindByIdAsync(session.Id, Token))!.PlayedAt!.Value;

        Assert.Equal(stored, await PlayedAtAsync(scene.Id));
    }

    private static SessionPathStep Step(ArticleId scene) => new(SessionPathStepId.New(), scene, null, Now);

    private Task MigrateAsync() => new ArticlePlayedMigration().MigrateAsync(_database, Token);

    private async Task<Instant?> PlayedAtAsync(ArticleId id) =>
        (await Articles.FindByIdAsync(id, Token))!.Played.Value.PlayedAt;

    private async Task<Session> AddSessionAsync(Instant? playedAt, ArticleId scene)
    {
        var session = Session.Create(Campaign, "Session", new LocalDateTime(2026, 12, 4, 19, 0), Now);
        session.ChangePath([Step(scene)], Now);

        if (playedAt is { } played)
        {
            session.MarkPlayed(played);
        }

        await Sessions.AddAsync(session, Token);
        return session;
    }

    private async Task<ArticleId> AddFormerAsync()
    {
        var scene = Article.Create(ContentLanguage.English, _scope, "Tavern", ArticleCategory.Scene, null, null, Now);
        var document = ArticleDocument.From(scene).ToBsonDocument();
        document.Remove("playedAt");
        await _database.GetCollection<BsonDocument>(ArticleDocument.CollectionName)
            .InsertOneAsync(document, cancellationToken: Token);
        return scene.Id;
    }
}
