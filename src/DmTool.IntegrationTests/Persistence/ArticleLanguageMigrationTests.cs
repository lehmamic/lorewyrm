using DmTool.Application.Abstractions.Persistence;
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

public sealed class ArticleLanguageMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly World _world = WorldFactory.Own(UserId.New());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MongoArticleRepository Repository => new(_database);

    private IMongoCollection<BsonDocument> Raw => _database.GetCollection<BsonDocument>(ArticleDocument.CollectionName);

    [Fact]
    public async Task FormerTextsBecomeTheGermanOneByteForByteAndASecondRunChangesNothing()
    {
        var campaign = CampaignFactory.Start(_world, UserId.New());
        var captain = await AddFormerAsync(Text(ArticleFactory.InWorld(_world, "Captain", ArticleCategory.Profession)));
        var npc = ArticleFactory.InCampaign(campaign, "Vex", ArticleCategory.Person);
        Text(npc);
        npc.TakeRoleFrom(
            ContentLanguage.English, (await Repository.FindByIdAsync(captain, Token))!, Later);
        npc.ChangeAliases(ContentLanguage.English, ["Die Rote Viper"], Later);
        npc.ChangeNpc(new NpcTexts("Narbe  über\r\ndem Auge", null, "Gold", "Hasst Mira", "Ein Geist", "Spionin"), Later);
        await AddFormerAsync(npc);
        var bare = await AddFormerAsync(ArticleFactory.InWorld(_world, "Bare"));
        await Raw.UpdateOneAsync(
            Builders<BsonDocument>.Filter.Eq("_id", new BsonBinaryData(bare.Value, GuidRepresentation.Standard)),
            Builders<BsonDocument>.Update.Unset("summary").Unset("aliases").Unset("npc").Unset("version").Unset("references"),
            cancellationToken: Token);
        var before = await RawAsync();

        await MigrateAsync();

        var after = await RawAsync();
        foreach (var (id, document) in after)
        {
            Assert.Equal(Rest(before[id]), Rest(document));
            Assert.Equal(before[id].GetValue("version", 0).ToInt64() + 1, document["version"].ToInt64());
            var text = Assert.Single(document["texts"].AsBsonArray).AsBsonDocument;
            Assert.Equal("de", text["language"].AsString);
            foreach (var field in new[] { "name", "aliases", "summary", "role", "content" })
            {
                Assert.Equal(before[id].GetValue(field, BsonNull.Value), text.GetValue(field, BsonNull.Value));
            }
        }

        var loaded = (await Repository.FindByIdAsync(npc.Id, Token))!;
        var german = Assert.Single(loaded.Texts);
        Assert.Equal(
            (ContentLanguage.German, "Vex", "Captain", (ArticleId?)captain, "Text\nZeilen"),
            (german.Language, german.Name, german.Role, german.RoleSource, german.Content));
        Assert.Equal(["Die Rote Viper"], german.Aliases);
        Assert.Equal(npc.Text().Npc, german.Npc);
        Assert.Equal("Bare", Assert.Single((await Repository.FindByIdAsync(bare, Token))!.Texts).Name);

        await MigrateAsync();
        Assert.Equal(after, await RawAsync());
    }

    [Fact]
    public async Task ASaveBasedOnTheVersionBeforeTheMigrationIsRefused()
    {
        var stale = (await Repository.FindByIdAsync(await AddFormerAsync(ArticleFactory.InWorld(_world)), Token))!;

        await MigrateAsync();

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => Repository.UpdateAsync(stale, Token));
    }

    [Fact]
    public async Task ADocumentWrittenByAnOlderServerIsReadAsGermanAndMigratedAgain()
    {
        var article = ArticleFactory.InWorld(_world, "Port Lantern");
        await Repository.AddAsync(article, Token);
        // An older server replaces the whole document and knows nothing of texts.
        await Raw.UpdateOneAsync(
            FilterDefinition<BsonDocument>.Empty,
            Builders<BsonDocument>.Update.Unset("texts").Set("name", "Laternenhafen"),
            cancellationToken: Token);

        var read = Assert.Single((await Repository.FindByIdAsync(article.Id, Token))!.Texts);
        Assert.Equal((ContentLanguage.German, "Laternenhafen"), (read.Language, read.Name));

        await MigrateAsync();

        Assert.Equal("Laternenhafen", Assert.Single((await RawAsync())[article.Id]["texts"].AsBsonArray)["name"].AsString);
    }

    private static Article Text(Article article)
    {
        article.Update(
            ContentLanguage.English, article.Text().Name, article.Category, article.Status, "Kurz", "Text\nZeilen", Later);
        return article;
    }

    private static BsonDocument Rest(BsonDocument document)
    {
        var rest = document.DeepClone().AsBsonDocument;
        rest.Remove("texts");
        rest.Remove("version");
        return rest;
    }

    private Task MigrateAsync() => new ArticleLanguageMigration().MigrateAsync(_database, Token);

    // A document as a server before the languages wrote it.
    private async Task<ArticleId> AddFormerAsync(Article article)
    {
        var document = ArticleDocument.From(article).ToBsonDocument();
        document.Remove("texts");
        await Raw.InsertOneAsync(document, cancellationToken: Token);
        return article.Id;
    }

    private async Task<Dictionary<ArticleId, BsonDocument>> RawAsync() =>
        (await Raw.Find(FilterDefinition<BsonDocument>.Empty).ToListAsync(Token))
        .ToDictionary(document => ArticleId.From(document["_id"].AsGuid));
}
