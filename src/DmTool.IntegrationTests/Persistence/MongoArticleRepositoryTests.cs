using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Testing;
using MongoDB.Bson;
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
        villain.Update(ContentLanguage.English, "Captain Vex", ArticleCategory.Person, ArticleStatus.Outdated, "Smuggler", "# Vex", Later);
        villain.ReplaceReferences([(ArticleReferenceFields.Location, town)], Later);

        foreach (var article in new[] { town, plot, villain })
        {
            await repository.AddAsync(article, Token);
        }

        var loaded = await repository.FindByIdAsync(villain.Id, Token);

        Assert.NotNull(loaded);
        Assert.Equal(ArticleScope.OfCampaign(world.Id, campaign.Id), loaded.Scope);
        Assert.Equal(plot.Id, loaded.ParentId);
        Assert.Equal(ArticleStatus.Outdated, loaded.Status);
        Assert.Equal("Smuggler", loaded.Text().Summary);
        Assert.Equal("# Vex", loaded.Text().Content);
        Assert.Equal([new ArticleReference(ArticleReferenceFields.Location, town.Id)], loaded.References);
    }

    [Fact]
    public async Task StoresAReadyArticleAsADraftThatAnOlderServerCanRead()
    {
        var database = mongo.NewDatabase();
        var repository = await CreateAsync(database);
        var article = ArticleFactory.InWorld(WorldFactory.Own(UserId.New()));
        article.ChangeStatus(ArticleStatus.Ready, Later);
        await repository.AddAsync(article, Token);
        var documents = database.GetCollection<BsonDocument>(ArticleDocument.CollectionName);

        var stored = await documents.Find(FilterDefinition<BsonDocument>.Empty).SingleAsync(Token);
        Assert.Equal("Draft", stored["status"].AsString);
        Assert.True(stored["isReady"].AsBoolean);
        Assert.Equal(ArticleStatus.Ready, (await repository.FindByIdAsync(article.Id, Token))!.Status);

        await documents.UpdateOneAsync(
            FilterDefinition<BsonDocument>.Empty,
            Builders<BsonDocument>.Update.Set("status", "Ready").Unset("isReady"),
            cancellationToken: Token);
        Assert.Equal(ArticleStatus.Ready, (await repository.FindByIdAsync(article.Id, Token))!.Status);

        await documents.UpdateOneAsync(
            FilterDefinition<BsonDocument>.Empty,
            Builders<BsonDocument>.Update.Set("status", "Stub").Set("isReady", true),
            cancellationToken: Token);
        var loaded = (await repository.FindByIdAsync(article.Id, Token))!;
        Assert.Equal(ArticleStatus.Stub, loaded.Status);

        loaded.ChangeStatus(ArticleStatus.Published, Later);
        await repository.UpdateAsync(loaded, Token);
        Assert.False((await documents.Find(FilterDefinition<BsonDocument>.Empty).SingleAsync(Token)).Contains("isReady"));
    }

    [Fact]
    public async Task StoresAliasesAndLoadsDocumentsWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = await CreateAsync(database);
        var article = ArticleFactory.InWorld(WorldFactory.Own(UserId.New()));
        article.ChangeAliases(ContentLanguage.English, ["Lantern Bay"], Later);
        await repository.AddAsync(article, Token);

        Assert.Equal(["Lantern Bay"], (await repository.FindByIdAsync(article.Id, Token))!.Text().Aliases);

        await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateOneAsync(
            document => document.Id == article.Id,
            Builders<ArticleDocument>.Update.Unset(document => document.Aliases).Unset(document => document.Texts),
            cancellationToken: Token);

        Assert.Empty((await repository.FindByIdAsync(article.Id, Token))!.Text().Aliases);
    }

    [Fact]
    public async Task StoresEveryLanguageAndTheGermanOneInTheFieldsOlderServersRead()
    {
        var database = mongo.NewDatabase();
        var repository = await CreateAsync(database);
        var article = ArticleFactory.InWorld(WorldFactory.Own(UserId.New()), "Toll House");
        article.Update(ContentLanguage.German, "Zollhaus", article.Category, null, "Am Fluss", "# Zoll", Later);
        await repository.AddAsync(article, Token);

        var loaded = (await repository.FindByIdAsync(article.Id, Token))!;
        var document = await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName)
            .Find(stored => stored.Id == article.Id)
            .SingleAsync(Token);

        Assert.Equal(
            article.Texts.Select(text => (text.Language, text.Name, text.Summary)),
            loaded.Texts.Select(text => (text.Language, text.Name, text.Summary)));
        Assert.Equal(("Zollhaus", "Am Fluss", "# Zoll"), (document.Name, document.Summary, document.Content));
    }

    [Fact]
    public async Task StoresAssignedNpcsAndLoadsDocumentsWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoArticleRepository(database);
        var gameMaster = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(gameMaster), gameMaster);
        var scene = ArticleFactory.InCampaign(campaign, "The pier", ArticleCategory.Scene);
        var vex = ArticleFactory.InCampaign(campaign, "Vex", ArticleCategory.Person);
        scene.AssignNpc(vex, Later);
        await repository.AddAsync(scene, Token);

        Assert.Equal([vex.Id], (await repository.FindByIdAsync(scene.Id, Token))!.AssignedNpcs.Value);

        await database.GetCollection<BsonDocument>(ArticleDocument.CollectionName)
            .UpdateManyAsync(new BsonDocument(), new BsonDocument("$unset", new BsonDocument("assignedNpcs", 1)), cancellationToken: Token);

        Assert.Empty((await repository.FindByIdAsync(scene.Id, Token))!.AssignedNpcs.Value);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task AnOutlineHasNoContentAndCannotBeSaved(bool isFromAnOlderServer)
    {
        var database = mongo.NewDatabase();
        var repository = await CreateAsync(database);
        var owner = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(owner), owner);
        var npc = ArticleFactory.InCampaign(campaign, "Captain Vex", ArticleCategory.Person);
        npc.Update(ContentLanguage.English, "Captain Vex", ArticleCategory.Person, null, "Smuggler", "# Vex", Later);
        npc.ChangeStatus(ArticleStatus.Published, Later);
        npc.ChangeAliases(ContentLanguage.English, ["The Grey"], Later);
        npc.ChangeNpcTexts(ContentLanguage.English, new NpcTexts("Scar", "Navy", "Gold", "Hates Mira", "A ghost", "A spy"), Later);
        await repository.AddAsync(npc, Token);
        if (isFromAnOlderServer)
        {
            await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateManyAsync(
                _ => true, Builders<ArticleDocument>.Update.Unset(document => document.Texts), cancellationToken: Token);
        }

        var outline = Assert.Single(await repository.ListOutlinesByScopeAsync(npc.Scope, Token));

        Assert.Equal((npc.Id, npc.Category, true), (outline.Id, outline.Category, outline.IsPublished));
        var text = Assert.Single(outline.Texts);
        Assert.Equal(("Captain Vex", "Smuggler", null, NpcTexts.Empty), (text.Name, text.Summary, text.Content, text.Npc));
        Assert.Equal(["The Grey"], text.Aliases);
        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(outline, Token));
        Assert.Equal("# Vex", (await repository.FindByIdAsync(npc.Id, Token))!.Text().Content);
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
    public async Task StoresNpcDetailsAndLoadsDocumentsWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = await CreateAsync(database);
        var gameMaster = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(gameMaster), gameMaster);
        var statblockId = StatblockId.New();
        var dagger = CompendiumEntryId.From("dnd-2024:weapon:dagger");
        var vex = ArticleFactory.InCampaign(campaign, "Vex", ArticleCategory.Person);
        vex.ChangeNpc(
            new NpcTexts("Scar", "Navy", "Gold", "Hates Mira", "A ghost", "A spy"),
            Later,
            NpcStatblock.OfStatblock(statblockId),
            [LootItem.OfEntry(dagger), LootItem.OfText("2W6 gold")]);
        vex.ChangeStatus(ArticleStatus.Published, Later);
        var old = ArticleFactory.InCampaign(campaign, "Old", ArticleCategory.Person);
        await repository.AddAsync(vex, Token);
        await repository.AddAsync(old, Token);
        await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateOneAsync(
            document => document.Id == old.Id,
            Builders<ArticleDocument>.Update.Unset(document => document.Npc).Unset(document => document.Texts),
            cancellationToken: Token);

        var loaded = (await repository.FindByIdAsync(vex.Id, Token))!;
        var loadedOld = (await repository.FindByIdAsync(old.Id, Token))!;

        Assert.True(loaded.IsPublished);
        var npc = loaded.Npc!;
        var texts = loaded.Text().Npc;
        Assert.Equal(
            ("Scar", "Navy", "Gold", "Hates Mira", "A ghost"),
            (texts.Appearance, texts.Background, texts.Motivation?.Value, texts.Relationships?.Value, texts.Rumours?.Value));
        Assert.Equal(vex.Text().Npc.Secret, texts.Secret);
        Assert.Equal(vex.Npc!.Statblock, npc.Statblock);
        Assert.NotNull(texts.Secret);
        Assert.NotNull(npc.Statblock);
        Assert.False(loadedOld.IsPublished);
        Assert.Null(loadedOld.Npc);
    }

    [Fact]
    public async Task AStaleSaveDoesNotPublishAWithdrawnArticleAgain()
    {
        var repository = await CreateAsync();
        var gameMaster = UserId.New();
        var campaign = CampaignFactory.Start(WorldFactory.Own(gameMaster), gameMaster);
        var vex = ArticleFactory.InCampaign(campaign, "Vex", ArticleCategory.Person);
        vex.ChangeStatus(ArticleStatus.Published, Later);
        await repository.AddAsync(vex, Token);
        var withdrawn = (await repository.FindByIdAsync(vex.Id, Token))!;
        var stale = (await repository.FindByIdAsync(vex.Id, Token))!;

        withdrawn.ChangeStatus(ArticleStatus.Draft, Later);
        await repository.UpdateAsync(withdrawn, Token);
        stale.Update(ContentLanguage.English, "Stale", ArticleCategory.Person, ArticleStatus.Published, null, null, Later);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        var stored = (await repository.FindByIdAsync(vex.Id, Token))!;
        Assert.False(stored.IsPublished);
        Assert.Equal("Vex", stored.Text().Name);
    }

    [Fact]
    public async Task AStaleSaveDoesNotRevertANewOrder()
    {
        var repository = await CreateAsync();
        var article = ArticleFactory.InWorld(WorldFactory.Own(UserId.New()));
        await repository.AddAsync(article, Token);
        var stale = (await repository.FindByIdAsync(article.Id, Token))!;

        article.MoveTo(3, Later);
        await repository.UpdateOrdersAsync([article], Later, Token);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        var current = (await repository.FindByIdAsync(article.Id, Token))!;
        Assert.Equal(3, current.Order);
        await repository.UpdateAsync(current, Token);
    }

    [Fact]
    public async Task SavesADocumentWithoutAVersionAndTwiceInARow()
    {
        var database = mongo.NewDatabase();
        var repository = await CreateAsync(database);
        var article = ArticleFactory.InWorld(WorldFactory.Own(UserId.New()));
        await repository.AddAsync(article, Token);
        await database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName).UpdateOneAsync(
            document => document.Id == article.Id,
            Builders<ArticleDocument>.Update.Unset(document => document.Version),
            cancellationToken: Token);
        var loaded = (await repository.FindByIdAsync(article.Id, Token))!;

        loaded.Update(ContentLanguage.English, "First", ArticleCategory.General, ArticleStatus.Draft, null, null, Later);
        await repository.UpdateAsync(loaded, Token);
        loaded.Update(ContentLanguage.English, "Second", ArticleCategory.General, ArticleStatus.Draft, null, null, Later);
        await repository.UpdateAsync(loaded, Token);

        Assert.Equal("Second", (await repository.FindByIdAsync(article.Id, Token))!.Text().Name);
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
