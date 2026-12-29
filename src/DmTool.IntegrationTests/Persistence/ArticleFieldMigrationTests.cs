using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class ArticleFieldMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly World _world = WorldFactory.Own(UserId.New());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private IMongoCollection<ArticleDocument> Articles =>
        _database.GetCollection<ArticleDocument>(ArticleDocument.CollectionName);

    private MongoArticleRepository Repository => new(_database);

    [Fact]
    public async Task MovesTheFieldsOfNpcsAndWorldPeopleAndNothingElse()
    {
        var campaign = CampaignFactory.Start(_world, UserId.New());
        var guild = await AddAsync(ArticleFactory.InWorld(_world, "Guild", ArticleCategory.Organisation));
        var town = await AddAsync(ArticleFactory.InWorld(_world, "Port Lantern"));
        var captain = ArticleFactory.InWorld(_world, "Captain", ArticleCategory.Profession);
        captain.Delete(Later);
        await AddAsync(captain);
        var npc = ArticleFactory.InCampaign(campaign, "Vex", ArticleCategory.Person);
        npc.ChangeNpc(
            new NpcTexts("Scar", null, null, null, null, "A spy"), Later, loot: [LootItem.OfText("2W6 gold")]);
        npc.ChangeStatus(ArticleStatus.Published, Later);
        ArticleReferenceDocument[] former =
            [new("role", captain.Id), new("affiliation", guild.Id), new("residence", town.Id)];
        await AddFormerAsync(npc, former);
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        await AddFormerAsync(person, former);
        var before = await RawAsync();

        await MigrateAsync();

        var after = await RawAsync();
        foreach (var id in new[] { npc.Id, person.Id })
        {
            var document = after[id];
            Assert.Equal("Captain", document["role"].AsString);
            Assert.Equal(
                ["affiliation", "faction", "location", "residence", "role"],
                document["references"].AsBsonArray.Select(reference => reference["field"].AsString).Order());
            Assert.Equal(1, document["version"].ToInt64());
            Assert.Equal(Unmigrated(before[id]), Unmigrated(document));

            var loaded = (await Repository.FindByIdAsync(id, Token))!;
            Assert.Equal("Captain", loaded.Text().Role);
            Assert.Equal(
                [new(ArticleReferenceFields.Faction, guild.Id), new(ArticleReferenceFields.Location, town.Id)],
                loaded.References);
        }

        Assert.Equal(before[guild.Id], after[guild.Id]);
        Assert.Equal(before[town.Id], after[town.Id]);

        await MigrateAsync();
        Assert.Equal(after, await RawAsync());
    }

    [Fact]
    public async Task LeavesTheRoleEmptyWhenTheArticleIsGone()
    {
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        await AddFormerAsync(person, [new("role", ArticleId.New())]);
        var before = await RawAsync();

        await MigrateAsync();

        Assert.Equal(before, await RawAsync());
        Assert.Null((await Repository.FindByIdAsync(person.Id, Token))!.Text().Role);
    }

    [Fact]
    public async Task ReadsFormerDocumentsBeforeTheMigration()
    {
        var captain = await AddAsync(ArticleFactory.InWorld(_world, "Captain", ArticleCategory.Profession));
        var town = await AddAsync(ArticleFactory.InWorld(_world));
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        await AddFormerAsync(person, [new("role", captain.Id), new("residence", town.Id)]);

        Article[] read =
        [
            (await Repository.FindByIdAsync(person.Id, Token))!,
            Assert.Single(await Repository.ListByIdsAsync([person.Id], Token)),
            (await Repository.ListByScopeAsync(person.Scope, Token)).Single(article => article.Id == person.Id),
        ];

        Assert.All(read, article =>
        {
            Assert.Equal("Captain", article.Text().Role);
            Assert.Equal([new ArticleReference(ArticleReferenceFields.Location, town.Id)], article.References);
        });
    }

    [Fact]
    public async Task ASavedDocumentHoldsBothNamesAndAClearedRoleStaysCleared()
    {
        var captain = await AddAsync(ArticleFactory.InWorld(_world, "Captain", ArticleCategory.Profession));
        var town = await AddAsync(ArticleFactory.InWorld(_world));
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        await AddFormerAsync(person, [new("role", captain.Id), new("residence", town.Id)]);
        await MigrateAsync();
        var loaded = (await Repository.FindByIdAsync(person.Id, Token))!;

        loaded.ChangeRole(ContentLanguage.Migrated, "", Later);
        await Repository.UpdateAsync(loaded, Token);
        await MigrateAsync();

        Assert.Null((await Repository.FindByIdAsync(person.Id, Token))!.Text().Role);
        var document = await Articles.Find(article => article.Id == person.Id).SingleAsync(Token);
        Assert.Equal(["location", "residence"], document.References.Select(reference => reference.Field));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task TheSourceOfATakenRoleSurvivesSavesThatDoNotSetTheRole(bool migrated)
    {
        var campaign = CampaignFactory.Start(_world, UserId.New());
        var captain = await AddAsync(ArticleFactory.InCampaign(campaign, "Captain", ArticleCategory.Profession));
        var npc = ArticleFactory.InCampaign(campaign, "Vex", ArticleCategory.Person);
        await AddFormerAsync(npc, [new("role", captain.Id)]);
        if (migrated)
        {
            await MigrateAsync();
        }

        var loaded = (await Repository.FindByIdAsync(npc.Id, Token))!;
        loaded.ChangeStatus(ArticleStatus.Published, Later);
        await Repository.UpdateAsync(loaded, Token);
        await MigrateAsync();

        var saved = (await Repository.FindByIdAsync(npc.Id, Token))!;
        Assert.Equal(("Captain", captain.Id), (saved.Text().Role, saved.Text().RoleSource));
        Assert.Empty(saved.References);
        var document = await Articles.Find(article => article.Id == npc.Id).SingleAsync(Token);
        Assert.Equal([new ArticleReferenceDocument("role", captain.Id)], document.References);
    }

    [Fact]
    public async Task ASaveBasedOnTheVersionBeforeTheMigrationIsRefused()
    {
        var town = await AddAsync(ArticleFactory.InWorld(_world));
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        await AddFormerAsync(person, [new("residence", town.Id)]);
        var stale = (await Repository.FindByIdAsync(person.Id, Token))!;

        await MigrateAsync();

        await Assert.ThrowsAsync<Application.Abstractions.Persistence.ConcurrentChangeException>(
            () => Repository.UpdateAsync(stale, Token));
    }

    private static BsonDocument Unmigrated(BsonDocument document)
    {
        var rest = document.DeepClone().AsBsonDocument;
        foreach (var name in new[] { "role", "references", "version" })
        {
            rest.Remove(name);
        }

        return rest;
    }

    private Task MigrateAsync() => new ArticleFieldMigration().MigrateAsync(_database, Token);

    private async Task<Article> AddAsync(Article article)
    {
        await Repository.AddAsync(article, Token);
        return article;
    }

    private async Task AddFormerAsync(Article article, IReadOnlyList<ArticleReferenceDocument> references)
    {
        await Articles.InsertOneAsync(
            ArticleDocument.From(article) with { References = references, Texts = null }, cancellationToken: Token);
        await Articles.UpdateOneAsync(
            document => document.Id == article.Id,
            Builders<ArticleDocument>.Update.Unset(document => document.Role),
            cancellationToken: Token);
    }

    private async Task<Dictionary<ArticleId, BsonDocument>> RawAsync() =>
        (await _database.GetCollection<BsonDocument>(ArticleDocument.CollectionName)
            .Find(FilterDefinition<BsonDocument>.Empty)
            .ToListAsync(Token))
        .ToDictionary(document => ArticleId.From(document["_id"].AsGuid));
}
