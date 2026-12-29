using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

public sealed class CompanionLinkMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly ArticleScope _scope = ArticleScope.OfCampaign(WorldId.New(), CampaignId.New());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MongoArticleRepository Articles => new(_database);

    private MongoCharacterRepository Characters => new(_database);

    [Fact]
    public async Task RestoresTheLinkThatAnOlderServerDropped()
    {
        var npc = await AddAsync(joins: false);
        var companion = await AddAsync(joins: true);
        var dropped = await AddAsync(joins: true);
        await _database.GetCollection<BsonDocument>(CharacterDocument.CollectionName).UpdateManyAsync(
            Builders<BsonDocument>.Filter.Eq("_id", dropped.Id.Value),
            Builders<BsonDocument>.Update.Unset("companionArticleId"),
            cancellationToken: Token);
        Assert.False((await LoadAsync(dropped)).IsCompanion);

        var moved = await AddAsync(joins: true);
        await _database.GetCollection<BsonDocument>(CharacterDocument.CollectionName).UpdateManyAsync(
            Builders<BsonDocument>.Filter.Eq("_id", moved.Id.Value),
            Builders<BsonDocument>.Update.Unset("companionArticleId").Set("campaignId", CampaignId.New().Value),
            cancellationToken: Token);

        await new CompanionLinkMigration().MigrateAsync(_database, Token);
        await new CompanionLinkMigration().MigrateAsync(_database, Token);

        var restored = await LoadAsync(dropped);
        Assert.Equal((dropped.CompanionArticleId, 1L), (restored.CompanionArticleId, restored.Version));
        Assert.False((await LoadAsync(moved)).IsCompanion);
        Assert.Equal((npc.NpcArticleId, null), ((await LoadAsync(npc)).NpcArticleId, (await LoadAsync(npc)).CompanionArticleId));
        Assert.Equal((companion.CompanionArticleId, null), ((await LoadAsync(companion)).CompanionArticleId, (await LoadAsync(companion)).Version));
    }

    private async Task<Character> LoadAsync(Character character) => (await Characters.FindByIdAsync(character.Id, Token))!;

    private async Task<Character> AddAsync(bool joins)
    {
        var article = Article.Create(ContentLanguage.English, _scope, "Vex", ArticleCategory.Person, null, null, WorldFactory.CreatedAt);
        var character = Character.StartForNpc(
            article.Id, _scope.CampaignId!.Value, RuleSystemId.From("dnd-2024"), "Vex", "create", "class", "{}",
            StateVersions.Current, WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        if (joins)
        {
            character.JoinGroup(null, WorldFactory.CreatedAt);
        }

        article.ChangeNpc(NpcDetails.Empty.WithStatblock(NpcStatblock.OfCharacter(character.Id)), WorldFactory.CreatedAt);
        await Articles.AddAsync(article, Token);
        await Characters.AddAsync(character, Token);
        return character;
    }
}
