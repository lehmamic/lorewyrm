using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Infrastructure.Persistence.Encounters;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class EncounterPlayedMigrationTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly IMongoDatabase _database = mongo.NewDatabase();
    private readonly CampaignId _campaign = CampaignId.New();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private MongoEncounterRepository Encounters => new(_database);

    private MongoSessionRepository Sessions => new(_database);

    [Fact]
    public async Task MarksEncountersWithTheLastEndOfTheirFights()
    {
        var (ended, running, never, onlyInADeletedSession) =
            (await AddFormerAsync(), await AddFormerAsync(), await AddFormerAsync(), await AddFormerAsync());
        var later = Now + Duration.FromHours(2);
        await AddSessionAsync(session => Fight(session, ended, Now), session => Fight(session, running, null));
        await AddSessionAsync(session => Fight(session, ended, later));
        await AddSessionAsync(session => Fight(session, onlyInADeletedSession, Now), session => session.Delete(Now));

        await MigrateAsync();

        Assert.Equal(later, await PlayedAtAsync(ended));
        Assert.Null(await PlayedAtAsync(running));
        Assert.Null(await PlayedAtAsync(never));
        Assert.Null(await PlayedAtAsync(onlyInADeletedSession));
    }

    [Fact]
    public async Task ASecondRunKeepsAMarkRemovedByHand()
    {
        var id = await AddFormerAsync();
        await AddSessionAsync(session => Fight(session, id, Now));
        await MigrateAsync();
        var encounter = (await Encounters.FindByIdAsync(id, Token))!;
        Assert.True(encounter.IsPlayed);
        encounter.MarkUnplayed(Now);
        await Encounters.UpdateAsync(encounter, Token);

        await MigrateAsync();

        Assert.Null(await PlayedAtAsync(id));
    }

    [Fact]
    public async Task TheEndOfAFightIsStoredEquallyInTheSessionAndTheEncounter()
    {
        var endedAt = Now + Duration.FromNanoseconds(1_234_567);
        var encounter = Encounter.Create(_campaign, "Ambush", null, null, Now);
        encounter.MarkPlayed(endedAt, endedAt);
        await Encounters.AddAsync(encounter, Token);
        var sessionId = await AddSessionAsync(session => Fight(session, encounter.Id, endedAt));

        var session = (await Sessions.FindByIdAsync(sessionId, Token))!;

        Assert.Equal(session.Run.Value.FindFight(encounter.Id)!.EndedAt, await PlayedAtAsync(encounter.Id));
    }

    private static void Fight(Session session, EncounterId id, Instant? endedAt)
    {
        session.StartFight(id, [], Now);

        if (endedAt is { } ended)
        {
            session.EndFight(id, ended);
        }
    }

    private Task MigrateAsync() => new EncounterPlayedMigration().MigrateAsync(_database, Token);

    private async Task<Instant?> PlayedAtAsync(EncounterId id) => (await Encounters.FindByIdAsync(id, Token))!.PlayedAt;

    private async Task<SessionId> AddSessionAsync(params Action<Session>[] changes)
    {
        var session = Session.Create(_campaign, "Session", null, Now);
        foreach (var change in changes)
        {
            change(session);
        }

        await Sessions.AddAsync(session, Token);
        return session.Id;
    }

    private async Task<EncounterId> AddFormerAsync()
    {
        var encounter = Encounter.Create(_campaign, "Ambush", null, null, Now);
        var document = EncounterDocument.From(encounter).ToBsonDocument();
        document.Remove("playedAt");
        await _database.GetCollection<BsonDocument>(EncounterDocument.CollectionName)
            .InsertOneAsync(document, cancellationToken: Token);
        return encounter.Id;
    }
}
