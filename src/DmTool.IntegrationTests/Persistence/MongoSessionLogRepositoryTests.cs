using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Testing;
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

    private static SessionLog Create(Session session) =>
        SessionLog.Create(session, UserId.New(), SessionLogKind.Notes, "x", null, null, Now);

    private async Task<MongoSessionLogRepository> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new SessionLogIndexes().CreateAsync(database, Token);
        return new MongoSessionLogRepository(database);
    }
}
