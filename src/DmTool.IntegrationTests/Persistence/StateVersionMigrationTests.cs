using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using DmTool.Infrastructure.Persistence;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Infrastructure.Persistence.Statblocks;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Persistence;

public sealed class StateVersionMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private readonly IMongoDatabase _database = mongo.NewDatabase();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ACharacterTakesTheVersionOfItsCalculationOrTheFirstKnownOne()
    {
        var calculated = await AddCharacterAsync("0.7.0");
        var draft = await AddCharacterAsync(null);
        var deleted = await AddCharacterAsync("0.8.0", isDeleted: true);

        await MigrateAsync(new CharacterStateVersionMigration());

        Assert.Equal(("0.7.0", 2L), await StoredAsync(CharacterDocument.CollectionName, calculated));
        Assert.Equal(("0.9.1", 2L), await StoredAsync(CharacterDocument.CollectionName, draft));
        Assert.Equal(("0.8.0", 2L), await StoredAsync(CharacterDocument.CollectionName, deleted));
    }

    [Fact]
    public async Task ACharacterThatKnowsItsVersionKeepsIt()
    {
        var known = await AddCharacterAsync("0.7.0", isFormer: false);
        var former = await AddCharacterAsync(null);

        await MigrateAsync(new CharacterStateVersionMigration());
        await MigrateAsync(new CharacterStateVersionMigration());

        Assert.Equal((StateVersions.Current.Value, 1L), await StoredAsync(CharacterDocument.CollectionName, known));
        Assert.Equal(("0.9.1", 2L), await StoredAsync(CharacterDocument.CollectionName, former));
    }

    [Fact]
    public async Task AStatblockTakesTheFirstKnownVersionOnce()
    {
        var known = await AddStatblockAsync(isFormer: false);
        var former = await AddStatblockAsync(isFormer: true);
        Assert.Equal(
            "0.9.1",
            (await new MongoStatblockRepository(_database).FindByIdAsync(StatblockId.From(former), Token))!.StateVersion.Value);

        await MigrateAsync(new StatblockStateVersionMigration());
        await MigrateAsync(new StatblockStateVersionMigration());

        Assert.Equal((StateVersions.Current.Value, 1L), await StoredAsync(StatblockDocument.CollectionName, known));
        Assert.Equal(("0.9.1", 2L), await StoredAsync(StatblockDocument.CollectionName, former));
    }

    [Fact]
    public async Task ADocumentAnOldServerWroteIsReadWithTheVersionOfItsCalculation()
    {
        var id = await AddCharacterAsync("0.7.0");

        var character = (await new MongoCharacterRepository(_database).FindByIdAsync(CharacterId.From(id), Token))!;

        Assert.Equal(PluginVersion.From("0.7.0"), character.StateVersion);
        Assert.Null(character.Calculation!.ContentPacks);
    }

    private Task MigrateAsync(ICollectionMigration migration) => migration.MigrateAsync(_database, Token);

    private async Task<Guid> AddCharacterAsync(string? calculatedWith, bool isDeleted = false, bool isFormer = true)
    {
        var character = CharacterFactory.InCampaign(CampaignId.New(), "Mira");
        if (calculatedWith is not null)
        {
            character.RecordCalculation(new CharacterCalculation(
                calculatedWith, WorldFactory.CreatedAt, "{}", new Dictionary<string, string>()));
        }

        if (isDeleted)
        {
            character.Delete(WorldFactory.CreatedAt);
        }

        character.MarkSaved(1);
        var document = CharacterDocument.From(character).ToBsonDocument();
        if (isFormer && character.Calculation is not null)
        {
            document["calculation"].AsBsonDocument.Remove("contentPacks");
        }

        await InsertAsync(CharacterDocument.CollectionName, document, isFormer);
        return character.Id.Value;
    }

    private async Task<Guid> AddStatblockAsync(bool isFormer)
    {
        var statblock = Statblock.Create(
            CampaignId.New(), "Guard", "{}", null, StateVersions.Current, WorldFactory.CreatedAt);
        statblock.MarkSaved(1);
        await InsertAsync(StatblockDocument.CollectionName, StatblockDocument.From(statblock).ToBsonDocument(), isFormer);
        return statblock.Id.Value;
    }

    private Task InsertAsync(string collection, BsonDocument document, bool isFormer)
    {
        if (isFormer)
        {
            document.Remove("stateVersion");
        }

        return _database.GetCollection<BsonDocument>(collection).InsertOneAsync(document, cancellationToken: Token);
    }

    private async Task<(string StateVersion, long Version)> StoredAsync(string collection, Guid id)
    {
        var document = await _database.GetCollection<BsonDocument>(collection)
            .Find(new BsonDocument("_id", new BsonBinaryData(id, GuidRepresentation.Standard)))
            .SingleAsync(Token);
        return (document["stateVersion"].AsString, document["version"].ToInt64());
    }
}
