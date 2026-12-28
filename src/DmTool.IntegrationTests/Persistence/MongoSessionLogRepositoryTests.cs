using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoSessionLogRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly Session _session = Session.Create(CampaignId.New(), "Session 1", null, Now);

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresEveryField()
    {
        var repository = await CreateAsync();
        var author = UserId.New();
        var character = CharacterId.New();
        var log = SessionLog.Create(_session, author, SessionLogKind.GameMaster, "Open", "Secret", null, Now);
        log.SetSecretRelease(true, Now);
        var diary = SessionLog.Create(_session, author, SessionLogKind.Diary, "Dear diary", null, character, Now);
        diary.SetRelease(true, Now);
        await repository.AddAsync(log, Token);
        await repository.AddAsync(diary, Token);

        var loadedLog = (await repository.FindByIdAsync(log.Id, Token))!;
        var loadedDiary = (await repository.FindByIdAsync(diary.Id, Token))!;

        Assert.Equal(
            (_session.Id, _session.CampaignId, author, SessionLogKind.GameMaster, "Open", "Secret", true, Now),
            (loadedLog.SessionId, loadedLog.CampaignId, loadedLog.AuthorId, loadedLog.Kind, loadedLog.Text,
                loadedLog.Secret.Value, loadedLog.IsSecretReleased, loadedLog.CreatedAt));
        Assert.Equal((character, true, ""), (loadedDiary.CharacterId, loadedDiary.IsReleased, loadedDiary.Secret.Value));
    }

    [Fact]
    public async Task ListsTheLiveLogsOfASession()
    {
        var repository = await CreateAsync();
        var live = Create(_session);
        var deleted = Create(_session);
        deleted.Delete(Now);
        foreach (var log in new[] { live, deleted, Create(Session.Create(_session.CampaignId, "Session 2", null, Now)) })
        {
            await repository.AddAsync(log, Token);
        }

        Assert.Equal([live.Id], (await repository.ListBySessionAsync(_session.Id, Token)).Select(log => log.Id));
    }

    [Fact]
    public async Task ListsTheLiveLogsOfSeveralSessionsByKindAndCharacter()
    {
        var repository = await CreateAsync();
        var character = CharacterId.New();
        var second = Session.Create(_session.CampaignId, "Session 2", null, Now);
        var notes = Create(_session);
        var diary = SessionLog.Create(second, UserId.New(), SessionLogKind.Diary, "x", null, character, Now);
        var other = SessionLog.Create(second, UserId.New(), SessionLogKind.Diary, "x", null, CharacterId.New(), Now);
        var deleted = Create(second);
        deleted.Delete(Now);
        var elsewhere = Create(Session.Create(_session.CampaignId, "Session 3", null, Now));
        foreach (var log in new[] { notes, diary, other, deleted, elsewhere })
        {
            await repository.AddAsync(log, Token);
        }

        SessionId[] ids = [_session.Id, second.Id];
        async Task<IEnumerable<Guid>> FindAsync(SessionLogKind? kind, CharacterId? by) =>
            (await repository.ListBySessionsAsync(ids, kind, by, Token)).Select(log => log.Id.Value).Order();

        Assert.Equal(new[] { notes.Id.Value, diary.Id.Value, other.Id.Value }.Order(), await FindAsync(null, null));
        Assert.Equal([notes.Id.Value], await FindAsync(SessionLogKind.Notes, null));
        Assert.Equal([diary.Id.Value], await FindAsync(null, character));
        Assert.Empty(await FindAsync(SessionLogKind.Notes, character));
    }

    [Fact]
    public async Task ListsTheHeadsOfTheLiveDiariesOfCharacters()
    {
        var repository = await CreateAsync();
        var author = UserId.New();
        var character = CharacterId.New();
        var diary = SessionLog.Create(_session, author, SessionLogKind.Diary, "x", null, character, Now);
        diary.SetRelease(true, Now);
        var deleted = SessionLog.Create(_session, author, SessionLogKind.Diary, "x", null, character, Now);
        deleted.Delete(Now);
        var unnamed = SessionLog.Create(_session, author, SessionLogKind.Diary, "x", null, null, Now);
        foreach (var log in new[] { diary, deleted, unnamed, Create(_session) })
        {
            await repository.AddAsync(log, Token);
        }

        Assert.Equal(
            [new DiaryHead(_session.Id, author, character, IsReleased: true)],
            await repository.ListDiaryHeadsAsync([_session.Id], Token));
    }

    [Fact]
    public async Task RefusesAStaleSave()
    {
        var repository = await CreateAsync();
        var log = Create(_session);
        await repository.AddAsync(log, Token);
        var first = (await repository.FindByIdAsync(log.Id, Token))!;
        var stale = (await repository.FindByIdAsync(log.Id, Token))!;

        first.SetRelease(true, Now);
        await repository.UpdateAsync(first, Token);
        stale.Delete(Now);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => repository.UpdateAsync(stale, Token));
        Assert.False((await repository.FindByIdAsync(log.Id, Token))!.IsDeleted);
    }

    [Fact]
    public async Task ListsTheCandidatesOfTheCampaigns()
    {
        var repository = await CreateAsync();
        var since = Now + Duration.FromDays(10);
        var old = Create(_session);
        var released = Create(_session);
        released.SetRelease(true, since);
        var played = Create(Session.Create(_session.CampaignId, "Played", null, Now));
        var fresh = SessionLog.Create(_session, UserId.New(), SessionLogKind.Notes, "x", null, null, since);
        var deleted = SessionLog.Create(_session, UserId.New(), SessionLogKind.Notes, "x", null, null, since);
        deleted.Delete(since);
        var foreign = SessionLog.Create(
            Session.Create(CampaignId.New(), "Elsewhere", null, Now), UserId.New(), SessionLogKind.Notes, "x", null, null, since);
        foreach (var log in new[] { old, released, played, fresh, deleted, foreign })
        {
            await repository.AddAsync(log, Token);
        }

        var found = await repository.ListSharedCandidatesAsync([_session.CampaignId], [played.SessionId], since, Token);

        Assert.Equal(
            new[] { released.Id.Value, played.Id.Value, fresh.Id.Value }.Order(), found.Select(log => log.Id.Value).Order());
        Assert.Equal(since, found.Single(log => log.Id == released.Id).ReleasedAt);
    }

    [Fact]
    public async Task LoadsDocumentsWithoutTheInstantsOfSharing()
    {
        var database = mongo.NewDatabase();
        var logs = new MongoSessionLogRepository(database);
        var sessions = new MongoSessionRepository(database);
        var log = Create(_session);
        log.SetRelease(true, Now);
        _session.Schedule(new LocalDateTime(2026, 12, 4, 19, 0), Now);
        _session.MarkPlayed(Now);
        await logs.AddAsync(log, Token);
        await sessions.AddAsync(_session, Token);
        Assert.Equal(Now, (await sessions.FindByIdAsync(_session.Id, Token))!.PlayedAt);

        await RemoveFieldAsync(database, "sessionLogs", "releasedAt");
        await RemoveFieldAsync(database, "sessions", "playedAt");

        Assert.Null((await logs.FindByIdAsync(log.Id, Token))!.ReleasedAt);
        Assert.Null((await sessions.FindByIdAsync(_session.Id, Token))!.PlayedAt);
    }

    private static async Task RemoveFieldAsync(IMongoDatabase database, string collection, string field)
    {
        var removed = await database.GetCollection<BsonDocument>(collection).UpdateManyAsync(
            FilterDefinition<BsonDocument>.Empty, Builders<BsonDocument>.Update.Unset(field), cancellationToken: Token);

        Assert.Equal(1, removed.ModifiedCount);
    }

    private static SessionLog Create(Session session) =>
        SessionLog.Create(session, UserId.New(), SessionLogKind.Notes, "x", null, null, Now);

    private async Task<MongoSessionLogRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new SessionLogIndexes().CreateAsync(database, Token);
        return new MongoSessionLogRepository(database);
    }
}
