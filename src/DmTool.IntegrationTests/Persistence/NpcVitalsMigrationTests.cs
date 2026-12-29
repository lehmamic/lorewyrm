using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class NpcVitalsMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly FighterCondition Prone = new(CompendiumEntryId.From("dnd-2024:condition:prone"), 1);

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly ArticleScope _scope = ArticleScope.OfCampaign(WorldId.New(), CampaignId.New());

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MongoArticleRepository Articles => new(_database);

    private MongoSessionRepository Sessions => new(_database);

    [Fact]
    public async Task CopiesTheValuesOfRunningFightsToNpcsWithoutVitals()
    {
        var (hurt, healthy, ended, own) =
            (await AddNpcAsync(), await AddNpcAsync(), await AddNpcAsync(), await AddNpcAsync(new NpcVitals(null, 1, 0, [])));
        var reset = await AddNpcAsync(NpcVitals.None);
        await AddFightAsync(isEnded: false, (hurt, 4), (healthy, 0), (own, 7), (reset, 7));
        await AddFightAsync(isEnded: true, (ended, 7));

        await MigrateAsync();
        await MigrateAsync();

        var migrated = (await Articles.FindByIdAsync(hurt, Token))!;
        Assert.Equal(new NpcVitals(18, 4, 0, [Prone]), migrated.Vitals?.Value);
        Assert.Equal((1L, null), (migrated.Version, migrated.UpdatedAt));
        Assert.Null((await Articles.FindByIdAsync(healthy, Token))!.Vitals);
        Assert.Null((await Articles.FindByIdAsync(ended, Token))!.Vitals);
        Assert.Equal(1, (await Articles.FindByIdAsync(own, Token))!.Vitals?.Value.Damage);
        Assert.Equal(NpcVitals.None, (await Articles.FindByIdAsync(reset, Token))!.Vitals?.Value);
    }

    [Fact]
    public async Task ChoicesAndVitalsAreStoredAndOlderDocumentsStillLoad()
    {
        var toad = NpcStatblock.OfEntry(CompendiumEntryId.From("dnd-2024:monster:cave-toad"), [new("knack", ["hide"])]);
        var npc = Article.Create(ContentLanguage.English, _scope, "Vex", ArticleCategory.Person, null, null, Now);
        npc.ChangeNpc(NpcDetails.Empty.WithStatblock(toad), Now);
        npc.ChangeVitals(new NpcVitals(20, 3, 1, [Prone]));
        await Articles.AddAsync(npc, Token);

        var loaded = (await Articles.FindByIdAsync(npc.Id, Token))!;
        Assert.Equal(toad, loaded.Npc?.Statblock?.Value);
        Assert.Equal(npc.Vitals?.Value, loaded.Vitals?.Value);

        await _database.GetCollection<BsonDocument>(ArticleDocument.CollectionName).UpdateManyAsync(
            Builders<BsonDocument>.Filter.Empty,
            Builders<BsonDocument>.Update.Unset("vitals").Unset("npc.statblockChoices"),
            cancellationToken: Token);
        var former = (await Articles.FindByIdAsync(npc.Id, Token))!;
        Assert.Empty(former.Npc!.Statblock!.Value.Value.Choices);
        Assert.Null(former.Vitals);
    }

    private Task MigrateAsync() => new NpcVitalsMigration().MigrateAsync(_database, Token);

    private async Task<ArticleId> AddNpcAsync(NpcVitals? vitals = null)
    {
        var npc = Article.Create(ContentLanguage.English, _scope, "Vex", ArticleCategory.Person, null, null, Now);
        if (vitals is not null)
        {
            npc.ChangeVitals(vitals);
        }

        await Articles.AddAsync(npc, Token);
        return npc.Id;
    }

    private async Task AddFightAsync(bool isEnded, params (ArticleId Npc, int Damage)[] npcs)
    {
        var session = Session.Create(_scope.CampaignId!.Value, "Session", null, Now);
        var encounter = EncounterId.New();
        session.StartFight(
            encounter,
            [
                .. npcs.Select(npc => Contender.Of(
                    new Combatant(CombatantId.New(), "Vex", CombatantSource.OfNpc(npc.Npc), CombatantSide.Enemy, 1, []),
                    null,
                    new FighterValues(null, 18))),
            ],
            Now);
        var fighters = session.Run.Value.FindFight(encounter)!.Fighters;
        session.ChangeFight(
            encounter,
            0,
            null,
            [
                .. fighters.Zip(npcs, (fighter, npc) => new FighterState(
                    fighter.Id, null, 18, npc.Damage, npc.Damage > 0 ? [Prone] : [], IsOut: false)),
            ],
            [],
            Now);
        if (isEnded)
        {
            session.EndFight(encounter, Now);
        }

        await Sessions.AddAsync(session, Token);
    }
}
