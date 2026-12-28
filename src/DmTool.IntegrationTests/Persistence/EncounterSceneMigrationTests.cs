using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using DmTool.Infrastructure.Persistence.Encounters;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class EncounterSceneMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly CampaignId _campaign = CampaignId.New();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MongoEncounterRepository Encounters => new(_database);

    private IMongoCollection<BsonDocument> Documents =>
        _database.GetCollection<BsonDocument>(EncounterDocument.CollectionName);

    [Fact]
    public async Task ReadsTheSingleSceneOfAFormerDocumentBeforeAndAfterTheMigration()
    {
        var scene = ArticleId.New();
        var (linked, loose) = (await AddFormerAsync(scene), await AddFormerAsync());
        Assert.Equal([scene], await ScenesAsync(linked));
        Assert.Empty(await ScenesAsync(loose));

        await MigrateAsync();

        Assert.Equal([scene], await ScenesAsync(linked));
        Assert.Empty(await ScenesAsync(loose));
        Assert.Single((await RawAsync(linked))["sceneIds"].AsBsonArray);
        Assert.Empty((await RawAsync(loose))["sceneIds"].AsBsonArray);
    }

    [Fact]
    public async Task ASecondRunChangesNothing()
    {
        var id = await AddFormerAsync(ArticleId.New());
        await MigrateAsync();
        var migrated = await RawAsync(id);

        await MigrateAsync();

        Assert.Equal(migrated, await RawAsync(id));
    }

    [Fact]
    public async Task RepairsWhatAPodOfTheVersionBeforeWrote()
    {
        var (first, moved) = (ArticleId.New(), ArticleId.New());
        var encounter = Encounter.Create(_campaign, "Ambush", [first, ArticleId.New()], null, Now);
        await Encounters.AddAsync(encounter, Token);
        var written = await RawAsync(encounter.Id);
        written.Remove("sceneIds");
        written["sceneId"] = Stored(moved);
        await Documents.ReplaceOneAsync(new BsonDocument("_id", written["_id"]), written, cancellationToken: Token);

        await MigrateAsync();

        Assert.Equal([moved], await ScenesAsync(encounter.Id));
        Assert.True((await RawAsync(encounter.Id)).Contains("sceneIds"));
    }

    [Fact]
    public async Task KeepsTheFirstSceneForAPodOfTheVersionBefore()
    {
        var (first, second) = (ArticleId.New(), ArticleId.New());
        var encounter = Encounter.Create(_campaign, "Ambush", [first, second], null, Now);
        await Encounters.AddAsync(encounter, Token);

        Assert.Equal(Stored(first), (await RawAsync(encounter.Id))["sceneId"]);
        Assert.Equal([first, second], await ScenesAsync(encounter.Id));

        encounter.ChangeScenes([], Now);
        await Encounters.UpdateAsync(encounter, Token);

        Assert.True((await RawAsync(encounter.Id))["sceneId"].IsBsonNull);
        Assert.Empty(await ScenesAsync(encounter.Id));
    }

    private Task MigrateAsync() => new EncounterSceneMigration().MigrateAsync(_database, Token);

    private async Task<IReadOnlyList<ArticleId>> ScenesAsync(EncounterId id) =>
        (await Encounters.FindByIdAsync(id, Token))!.SceneIds;

    private BsonValue Stored(ArticleId scene) =>
        EncounterDocument.From(Encounter.Create(_campaign, "Ambush", [scene], null, Now)).ToBsonDocument()["sceneId"];

    private async Task<BsonDocument> RawAsync(EncounterId id) =>
        await _database.GetCollection<EncounterDocument>(EncounterDocument.CollectionName)
            .Find(document => document.Id == id)
            .As<BsonDocument>()
            .SingleAsync(Token);

    private async Task<EncounterId> AddFormerAsync(params ArticleId[] scenes)
    {
        var encounter = Encounter.Create(_campaign, "Ambush", scenes, null, Now);
        var document = EncounterDocument.From(encounter).ToBsonDocument();
        document.Remove("sceneIds");
        await Documents.InsertOneAsync(document, cancellationToken: Token);
        return encounter.Id;
    }
}
