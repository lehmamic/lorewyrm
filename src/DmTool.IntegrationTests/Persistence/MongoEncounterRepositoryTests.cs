using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Infrastructure.Persistence.Encounters;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoEncounterRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresCombatantsParticipantsAndLinks()
    {
        var repository = await CreateAsync();
        var (scene, session, character) = (ArticleId.New(), SessionId.New(), CharacterId.New());
        var encounter = Encounter.Create(CampaignId.New(), "Ambush", [scene], session, Now);
        encounter.ChangeCombatants(
            [
                Row(CombatantSource.OfEntry(CompendiumEntryId.From("dnd-2024:monster:cave-toad")), 3, LootItem.OfText("2d6 gold")),
                Row(CombatantSource.OfStatblock(StatblockId.New()), 1, LootItem.OfEntry(CompendiumEntryId.From("dnd-2024:item:rope"))),
                Row(CombatantSource.OfNpc(ArticleId.New()), 1),
            ],
            Now);
        encounter.ChangeParticipants([character], Now);
        encounter.MarkPlayed(Now, Now);
        await repository.AddAsync(encounter, Token);

        var loaded = (await repository.FindByIdAsync(encounter.Id, Token))!;

        Assert.Equal(("Ambush", session), (loaded.Title, loaded.SessionId));
        Assert.Equal([scene], loaded.SceneIds);
        Assert.Equal(Now, loaded.PlayedAt);
        Assert.Equal([character], loaded.ParticipantIds!);
        Assert.Equal(
            encounter.Combatants.Select(row => (row.Id, row.Name, row.Source, row.Side, row.Quantity)),
            loaded.Combatants.Select(row => (row.Id, row.Name, row.Source, row.Side, row.Quantity)));
        Assert.Equal(encounter.Combatants.SelectMany(row => row.Loot), loaded.Combatants.SelectMany(row => row.Loot));
    }

    [Fact]
    public async Task StoresCarriersOfLootAndReadsLootStoredWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoEncounterRepository(database);
        var encounter = Encounter.Create(CampaignId.New(), "Ambush", [], null, Now);
        encounter.ChangeCombatants(
            [
                new Combatant(
                    CombatantId.New(), "Guard", CombatantSource.OfStatblock(StatblockId.New()), CombatantSide.Enemy, 3,
                    [new CombatantLoot(LootItem.OfText("Gold"), 2), new CombatantLoot(LootItem.OfText("Rope"))]),
            ],
            Now);
        await repository.AddAsync(encounter, Token);

        var loaded = (await repository.FindByIdAsync(encounter.Id, Token))!;
        Assert.Equal(encounter.Combatants[0].Loot, loaded.Combatants[0].Loot);

        var encounters = database.GetCollection<BsonDocument>(EncounterDocument.CollectionName);
        var stored = await encounters.Find(Builders<BsonDocument>.Filter.Empty).SingleAsync(Token);
        var loot = stored["combatants"][0]["loot"].AsBsonArray;
        Assert.True(loot[0].AsBsonDocument.Contains("carriers"));
        foreach (var item in loot)
        {
            item.AsBsonDocument.Remove("carriers");
        }

        await encounters.ReplaceOneAsync(Builders<BsonDocument>.Filter.Empty, stored, cancellationToken: Token);

        var old = (await repository.FindByIdAsync(encounter.Id, Token))!.Combatants[0].Loot;
        Assert.Equal([("Gold", (int?)null), ("Rope", null)], old.Select(item => (item.Item.Text!, item.Carriers)));
    }

    [Fact]
    public async Task StoresTheCountOfLootAndLeavesOutASingleOne()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoEncounterRepository(database);
        var encounter = Encounter.Create(CampaignId.New(), "Ambush", [], null, Now);
        var rope = CompendiumEntryId.From("dnd-2024:item:rope");
        encounter.ChangeCombatants(
            [Row(CombatantSource.OfStatblock(StatblockId.New()), 1, LootItem.OfEntry(rope, 3), LootItem.OfEntry(rope))],
            Now);
        await repository.AddAsync(encounter, Token);

        var loaded = (await repository.FindByIdAsync(encounter.Id, Token))!;
        Assert.Equal([3, 1], loaded.Combatants[0].Loot.Select(item => item.Item.Count));

        var encounters = database.GetCollection<BsonDocument>(EncounterDocument.CollectionName);
        var stored = await encounters.Find(Builders<BsonDocument>.Filter.Empty).SingleAsync(Token);
        var loot = stored["combatants"][0]["loot"].AsBsonArray;
        Assert.Equal(3, loot[0]["count"].AsInt32);
        Assert.True(loot[1].AsBsonDocument.GetValue("count", BsonNull.Value).IsBsonNull);

        loot[0].AsBsonDocument.Remove("count");
        loot[1].AsBsonDocument.Remove("count");
        await encounters.ReplaceOneAsync(Builders<BsonDocument>.Filter.Empty, stored, cancellationToken: Token);
        var old = (await repository.FindByIdAsync(encounter.Id, Token))!;
        Assert.All(old.Combatants[0].Loot, item => Assert.Equal(1, item.Item.Count));
    }

    [Fact]
    public async Task StoresHazardsAndReadsAnEncounterStoredWithoutThem()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoEncounterRepository(database);
        var encounter = Encounter.Create(CampaignId.New(), "Ambush", [], null, Now);
        var hazard = new EncounterHazard(
            HazardId.New(), "Pit", CompendiumEntryId.From("dnd-2024:snare:pit"), 2, "Behind the door", 14, 3);
        encounter.ChangeHazards([hazard], Now);
        await repository.AddAsync(encounter, Token);

        var loaded = Assert.Single((await repository.FindByIdAsync(encounter.Id, Token))!.Hazards);
        Assert.Equal(
            (hazard.Id, hazard.Name, hazard.EntryId, hazard.Quantity, hazard.Note, hazard.Initiative, hazard.Level),
            (loaded.Id, loaded.Name, loaded.EntryId, loaded.Quantity, loaded.Note, loaded.Initiative, loaded.Level));

        var encounters = database.GetCollection<BsonDocument>(EncounterDocument.CollectionName);
        await encounters.UpdateOneAsync(
            Builders<BsonDocument>.Filter.Empty, Builders<BsonDocument>.Update.Unset("hazards"), cancellationToken: Token);

        Assert.Empty((await repository.FindByIdAsync(encounter.Id, Token))!.Hazards);
    }

    [Fact]
    public async Task KeepsNobodyApartFromTheActiveParty()
    {
        var repository = await CreateAsync();
        var byDefault = Encounter.Create(CampaignId.New(), "Ambush", [], null, Now);
        var nobody = Encounter.Create(byDefault.CampaignId, "Trap", [], null, Now);
        nobody.ChangeParticipants([], Now);
        await repository.AddAsync(byDefault, Token);
        await repository.AddAsync(nobody, Token);

        Assert.True((await repository.FindByIdAsync(byDefault.Id, Token))!.UsesActiveParty);
        Assert.False((await repository.FindByIdAsync(nobody.Id, Token))!.UsesActiveParty);
    }

    [Fact]
    public async Task ListsOnlyLiveEncountersOfTheCampaign()
    {
        var repository = await CreateAsync();
        var live = Encounter.Create(CampaignId.New(), "Ambush", [], null, Now);
        var deleted = Encounter.Create(live.CampaignId, "Trap", [], null, Now);
        deleted.Delete(Now);
        await repository.AddAsync(live, Token);
        await repository.AddAsync(deleted, Token);
        await repository.AddAsync(Encounter.Create(CampaignId.New(), "Elsewhere", [], null, Now), Token);

        Assert.Equal([live.Id], (await repository.ListByCampaignAsync(live.CampaignId, Token)).Select(found => found.Id));
        Assert.Equal(2, (await repository.FindByIdsAsync([live.Id, deleted.Id], Token)).Count);
    }

    [Fact]
    public async Task RefusesAnUpdateOfAnOldVersion()
    {
        var repository = await CreateAsync();
        var encounter = Encounter.Create(CampaignId.New(), "Ambush", [], null, Now);
        await repository.AddAsync(encounter, Token);
        var first = (await repository.FindByIdAsync(encounter.Id, Token))!;
        var second = (await repository.FindByIdAsync(encounter.Id, Token))!;

        first.Rename("Trap", Now);
        await repository.UpdateAsync(first, Token);
        second.Rename("Chase", Now);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(second, Token));
        Assert.Equal("Trap", (await repository.FindByIdAsync(encounter.Id, Token))!.Title);
    }

    private static Combatant Row(CombatantSource source, int quantity, params LootItem[] loot) =>
        new(CombatantId.New(), "Guard", source, CombatantSide.Enemy, quantity, [.. loot.Select(item => new CombatantLoot(item))]);

    private async Task<MongoEncounterRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new EncounterIndexes().CreateAsync(database, Token);
        return new MongoEncounterRepository(database);
    }
}
