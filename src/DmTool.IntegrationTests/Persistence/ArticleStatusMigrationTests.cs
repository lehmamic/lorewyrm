using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

public sealed class ArticleStatusMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly Campaign _campaign = CampaignFactory.Start(WorldFactory.Own(UserId.New()), UserId.New());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MongoArticleRepository Repository => new(_database);

    private IMongoCollection<BsonDocument> Raw => _database.GetCollection<BsonDocument>(ArticleDocument.CollectionName);

    [Fact]
    public async Task CanonBecomesDraftAndNothingBecomesPublished()
    {
        var plot = await AddFormerAsync("Canon", isReleased: false, ArticleCategory.Plot);
        var releasedCanon = await AddFormerAsync("Canon", isReleased: true);
        var releasedDraft = await AddFormerAsync("Draft", isReleased: true);
        var stub = await AddFormerAsync("Stub", isReleased: false);
        var outdated = await AddFormerAsync("Outdated", isReleased: true);

        await MigrateAsync();

        Assert.Equal("Draft", (await RawAsync(plot))["status"].AsString);
        Assert.Equal("Draft", (await RawAsync(releasedCanon))["status"].AsString);
        Assert.Equal(ArticleStatus.Draft, await StatusAsync(releasedDraft));
        Assert.Equal(ArticleStatus.Stub, await StatusAsync(stub));
        Assert.Equal(ArticleStatus.Outdated, await StatusAsync(outdated));
        Assert.All(await Repository.ListByScopeAsync(Scope, Token), article => Assert.False(article.IsPublished));
    }

    [Fact]
    public async Task ASecondRunLeavesPublishedArticlesAlone()
    {
        var id = await AddFormerAsync("Canon", isReleased: true);
        await MigrateAsync();
        var article = (await Repository.FindByIdAsync(id, Token))!;
        article.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);
        await Repository.UpdateAsync(article, Token);
        var before = await RawAsync(id);

        await MigrateAsync();

        Assert.Equal(before, await RawAsync(id));
        Assert.Equal(ArticleStatus.Published, await StatusAsync(id));
        Assert.False(before.Contains("isReleased"));
    }

    [Fact]
    public async Task ACanonDocumentIsReadAsADraftBeforeTheMigration() =>
        Assert.Equal(ArticleStatus.Draft, await StatusAsync(await AddFormerAsync("Canon", isReleased: true)));

    [Fact]
    public async Task ASaveBasedOnTheVersionBeforeTheMigrationIsRefused()
    {
        var stale = (await Repository.FindByIdAsync(await AddFormerAsync("Canon", isReleased: false), Token))!;

        await MigrateAsync();

        await Assert.ThrowsAsync<Application.Abstractions.Persistence.ConcurrentChangeException>(
            () => Repository.UpdateAsync(stale, Token));
    }

    private ArticleScope Scope => ArticleScope.OfCampaign(_campaign.WorldId, _campaign.Id);

    private Task MigrateAsync() => new ArticleStatusMigration().MigrateAsync(_database, Token);

    private async Task<ArticleStatus> StatusAsync(ArticleId id) => (await Repository.FindByIdAsync(id, Token))!.Status;

    private async Task<BsonDocument> RawAsync(ArticleId id) =>
        (await Raw.Find(FilterDefinition<BsonDocument>.Empty).ToListAsync(Token))
        .Single(document => document["_id"].AsGuid == id.Value);

    private async Task<ArticleId> AddFormerAsync(
        string status, bool isReleased, ArticleCategory category = ArticleCategory.Person)
    {
        var article = ArticleFactory.InCampaign(_campaign, status, category);
        var document = ArticleDocument.From(article).ToBsonDocument();
        document["status"] = status;
        document["isReleased"] = isReleased;
        await Raw.InsertOneAsync(document, cancellationToken: Token);
        return article.Id;
    }
}
