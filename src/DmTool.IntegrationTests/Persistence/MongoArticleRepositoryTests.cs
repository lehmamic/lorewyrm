using DmTool.Domain.Articles;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Testing;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoArticleRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresAndLoadsAnArticleWithParentAndReferences()
    {
        var repository = await CreateAsync();
        var gameMaster = UserId.New();
        var world = WorldFactory.Own(gameMaster);
        var campaign = CampaignFactory.Start(world, gameMaster);
        var town = ArticleFactory.InWorld(world);
        var plot = ArticleFactory.InCampaign(campaign, "Act one");
        var villain = ArticleFactory.InCampaign(campaign, "Captain Vex", ArticleCategory.Person, plot);
        villain.Update("Captain Vex", ArticleCategory.Person, ArticleStatus.Canon, "Smuggler", "# Vex", Later);
        villain.ReplaceReferences([(ArticleReferenceFields.Residence, town)], Later);

        foreach (var article in new[] { town, plot, villain })
        {
            await repository.AddAsync(article, Token);
        }

        var loaded = await repository.FindByIdAsync(villain.Id, Token);

        Assert.NotNull(loaded);
        Assert.Equal(ArticleScope.OfCampaign(world.Id, campaign.Id), loaded.Scope);
        Assert.Equal(plot.Id, loaded.ParentId);
        Assert.Equal(ArticleStatus.Canon, loaded.Status);
        Assert.Equal("Smuggler", loaded.Summary);
        Assert.Equal("# Vex", loaded.Content);
        Assert.Equal([new ArticleReference(ArticleReferenceFields.Residence, town.Id)], loaded.References);
    }

    [Fact]
    public async Task ListsLiveArticlesOfExactlyOneScope()
    {
        var repository = await CreateAsync();
        var owner = UserId.New();
        var world = WorldFactory.Own(owner);
        var campaign = CampaignFactory.Start(world, owner);
        var wiki = ArticleFactory.InWorld(world, "Wiki");
        var deleted = ArticleFactory.InWorld(world, "Deleted");
        deleted.Delete(Later);
        var secret = ArticleFactory.InCampaign(campaign, "Secret");

        foreach (var article in new[] { wiki, deleted, secret })
        {
            await repository.AddAsync(article, Token);
        }

        Assert.Equal([wiki.Id], (await repository.ListByScopeAsync(ArticleScope.OfWorld(world.Id), Token)).Select(article => article.Id));
        Assert.Equal(
            [secret.Id],
            (await repository.ListByScopeAsync(ArticleScope.OfCampaign(world.Id, campaign.Id), Token)).Select(article => article.Id));
        Assert.Equal(2, (await repository.ListByIdsAsync([wiki.Id, deleted.Id], Token)).Count);
    }

    [Fact]
    public async Task UpdatesTheOrderOfSiblingsInOneWrite()
    {
        var repository = await CreateAsync();
        var world = WorldFactory.Own(UserId.New());
        var first = ArticleFactory.InWorld(world, "A");
        var second = ArticleFactory.InWorld(world, "B");
        await repository.AddAsync(first, Token);
        await repository.AddAsync(second, Token);

        second.MoveTo(0, Later);
        first.MoveTo(1, Later);
        await repository.UpdateOrdersAsync([second, first], Later, Token);

        Assert.Equal(0, (await repository.FindByIdAsync(second.Id, Token))!.Order);
        Assert.Equal(1, (await repository.FindByIdAsync(first.Id, Token))!.Order);
    }

    [Fact]
    public async Task StoresTheSourceKeyAndLoadsDocumentsWithoutOne()
    {
        var database = mongo.NewDatabase();
        var repository = await CreateAsync(database);
        var world = WorldFactory.Own(UserId.New());
        var imported = ArticleFactory.InWorld(world, sourceKey: "world/port");
        var old = ArticleFactory.InWorld(world, sourceKey: "world/old");
        await repository.AddAsync(imported, Token);
        await repository.AddAsync(old, Token);
        await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateOneAsync(
            document => document.Id == old.Id,
            Builders<ArticleDocument>.Update.Unset(document => document.SourceKey),
            cancellationToken: Token);

        Assert.Equal("world/port", (await repository.FindByIdAsync(imported.Id, Token))!.SourceKey);
        Assert.Null((await repository.FindByIdAsync(old.Id, Token))!.SourceKey);
    }

    [Fact]
    public async Task StoresTransitionsAndLoadsDocumentsWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = await CreateAsync(database);
        var gameMaster = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(gameMaster), gameMaster);
        var road = ArticleFactory.InCampaign(campaign, "Road", ArticleCategory.Scene);
        var camp = ArticleFactory.InCampaign(campaign, "Camp", ArticleCategory.Scene);
        road.ReplaceTransitions([(camp, "at night")], [], Later);
        await repository.AddAsync(road, Token);
        await repository.AddAsync(camp, Token);
        await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateOneAsync(
            document => document.Id == camp.Id,
            Builders<ArticleDocument>.Update.Unset(document => document.Transitions),
            cancellationToken: Token);

        Assert.Equal(
            [new SceneTransition(camp.Id, "at night")], (await repository.FindByIdAsync(road.Id, Token))!.Transitions);
        Assert.Empty((await repository.FindByIdAsync(camp.Id, Token))!.Transitions);
    }

    private async Task<MongoArticleRepository> CreateAsync(IMongoDatabase? existing = null)
    {
        var database = existing ?? mongo.NewDatabase();
        await new ArticleIndexes().CreateAsync(database, Token);
        return new MongoArticleRepository(database);
    }
}
