using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Notifications;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoNotificationRepositoryTests : IClassFixture<MongoFixture>
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly UserId _mira = UserId.New();
    private readonly UserId _tom = UserId.New();
    private readonly CampaignId _campaign = CampaignId.New();
    private readonly IMongoDatabase _database;
    private readonly MongoNotificationRepository _repository;

    public MongoNotificationRepositoryTests(MongoFixture mongo)
    {
        _database = mongo.NewDatabase();
        _repository = new MongoNotificationRepository(_database);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private IMongoCollection<BsonDocument> Raw => _database.GetCollection<BsonDocument>(NotificationDocument.CollectionName);

    [Fact]
    public async Task CountsAndPagesOnlyTheGivenCampaigns()
    {
        var session = SessionIn(_campaign);
        var elsewhere = SessionIn(CampaignId.New());
        var first = await AddAsync(_mira, session, minute: 0);
        var second = await AddAsync(_mira, session, minute: 1);
        var newest = await AddAsync(_mira, session, minute: 2);
        await AddAsync(_mira, elsewhere, minute: 3);
        await AddAsync(_tom, session, minute: 4);
        await _repository.MarkReadAsync(_mira, [first], null, [], Now, Token);

        var page = await _repository.ListInCampaignsAsync(_mira, [_campaign], [], [], 2, Token);

        Assert.Equal([newest, second], page.Notifications.Select(notification => notification.Id));
        Assert.Equal((3, 2), (page.TotalCount, page.UnreadCount));
        var none = await _repository.ListInCampaignsAsync(_mira, [], [], [], 2, Token);
        Assert.Equal((0, 0, 0), (none.Notifications.Count, none.TotalCount, none.UnreadCount));
    }

    [Fact]
    public async Task MarksTheNotificationsOfOneSessionAsRead()
    {
        var session = SessionIn(_campaign);
        var read = await AddAsync(_mira, session);
        await AddAsync(_mira, SessionIn(_campaign));
        await AddAsync(_tom, session);

        await _repository.MarkReadAsync(_mira, null, session.Id, [], Now, Token);

        Assert.Equal(
            read,
            Assert.Single(await _repository.ListNewestAsync(_mira, 40, Token), notification => notification.ReadAt is not null).Id);
        Assert.Null(Assert.Single(await _repository.ListNewestAsync(_tom, 40, Token)).ReadAt);
    }

    [Fact]
    public async Task DeletesAndRestoresOnlyOwnNotifications()
    {
        var session = SessionIn(_campaign);
        var (first, second) = (await AddAsync(_mira, session), await AddAsync(_mira, session, minute: 1));
        var foreign = await AddAsync(_tom, session);

        Assert.Equal([first], await _repository.DeleteAsync(_mira, [first, foreign], [], Now, Token));
        Assert.Equal([second], await _repository.DeleteAsync(_mira, null, [], Now, Token));
        Assert.Empty(await _repository.DeleteAsync(_mira, null, [], Now, Token));
        Assert.Empty(await _repository.ListNewestAsync(_mira, 40, Token));
        Assert.Equal(0, (await _repository.ListInCampaignsAsync(_mira, [_campaign], [], [], 40, Token)).TotalCount);
        Assert.Single(await _repository.ListNewestAsync(_tom, 40, Token));

        Assert.Empty(await _repository.RestoreAsync(_tom, [first], Token));
        Assert.Equal([first], await _repository.RestoreAsync(_mira, [first], Token));
        Assert.Equal(first, Assert.Single(await _repository.ListNewestAsync(_mira, 40, Token)).Id);
    }

    [Fact]
    public async Task LeavesOutTheRetractedOnesInTheListTheCountsAndTheChangesOfAll()
    {
        var session = SessionIn(_campaign);
        var retracted = await AddAsync(_mira, session, minute: 1);
        var shown = await AddAsync(_mira, session);

        var page = await _repository.ListInCampaignsAsync(_mira, [_campaign], [], [retracted], 40, Token);
        Assert.Equal(shown, Assert.Single(page.Notifications).Id);
        Assert.Equal((1, 1), (page.TotalCount, page.UnreadCount));

        await _repository.MarkReadAsync(_mira, null, null, [retracted], Now, Token);
        Assert.Equal([shown], await _repository.DeleteAsync(_mira, null, [retracted], Now, Token));

        var left = Assert.Single(await _repository.ListNewestAsync(_mira, 40, Token));
        Assert.Equal((retracted, null), (left.Id, left.ReadAt));
    }

    [Fact]
    public async Task ListsTheNewsOfSessionsWithWhatTheRecipientDeleted()
    {
        var session = SessionIn(_campaign);
        var (deleted, live) = (await AddAsync(_mira, session), await AddAsync(_mira, session, minute: 1));
        await _repository.DeleteAsync(_mira, [deleted], [], Now, Token);
        await AddAsync(_tom, session);
        await AddForSecretAsync(_mira, new NotificationSecret(CharacterId.New(), CharacterSecretId.New()));

        Assert.Equivalent(
            new[] { deleted, live },
            (await _repository.ListForSessionsAsync(_mira, Token)).Select(notification => notification.Id),
            strict: true);
    }

    [Fact]
    public async Task RemovesOnlyTheCancellationsOfOneSessionSinceItsDeletion()
    {
        var session = SessionIn(_campaign);
        var earlier = await AddAsync(_mira, session, minute: 0, NotificationKind.SessionCancelled);
        await AddAsync(_mira, session, minute: 1, NotificationKind.SessionCancelled);
        await AddAsync(_tom, session, minute: 2, NotificationKind.SessionCancelled);
        var dated = await AddAsync(_mira, session, minute: 3, NotificationKind.DateFixed);
        var elsewhere = await AddAsync(_mira, SessionIn(_campaign), minute: 4, NotificationKind.SessionCancelled);

        await _repository.RemoveCancellationsAsync(session.Id, Now + Duration.FromMinutes(1), Token);

        Assert.Equal(
            [elsewhere, dated, earlier],
            (await _repository.ListNewestAsync(_mira, 40, Token)).Select(notification => notification.Id));
        Assert.Empty(await _repository.ListNewestAsync(_tom, 40, Token));
    }

    [Theory]
    [InlineData(NotificationKind.PollOpened, "PollOpened")]
    [InlineData(NotificationKind.DateProposed, "DateProposed")]
    [InlineData(NotificationKind.DateFixed, "DateFixed")]
    [InlineData(NotificationKind.SessionCreated, "DateFixed")]
    [InlineData(NotificationKind.SessionMoved, "DateFixed")]
    [InlineData(NotificationKind.SessionCancelled, "DateFixed")]
    public async Task AReplicaOfThePreviousVersionReadsAKindThatItKnows(NotificationKind kind, string readByOldReplica)
    {
        await AddAsync(_mira, SessionIn(_campaign), kind: kind);

        var stored = await Raw.Find(Builders<BsonDocument>.Filter.Empty).SingleAsync(Token);

        Assert.Equal(readByOldReplica, stored["kind"].AsString);
        Assert.Equal(kind, Assert.Single(await _repository.ListNewestAsync(_mira, 40, Token)).Kind);
    }

    [Fact]
    public async Task ReadsADocumentOfThePreviousVersion()
    {
        var id = await AddAsync(_mira, SessionIn(_campaign), kind: NotificationKind.PollOpened);
        await Raw.UpdateOneAsync(
            Builders<BsonDocument>.Filter.Empty,
            Builders<BsonDocument>.Update.Unset("actualKind").Unset("deletedAt"),
            cancellationToken: Token);

        var found = Assert.Single((await _repository.ListInCampaignsAsync(_mira, [_campaign], [], [], 40, Token)).Notifications);

        Assert.Equal((id, NotificationKind.PollOpened, null), (found.Id, found.Kind, found.DeletedAt));
        Assert.Equal([id], await _repository.DeleteAsync(_mira, null, [], Now, Token));
    }

    [Fact]
    public async Task ANotificationOfASecretIsStoredAndReadableForAReplicaOfThePreviousVersion()
    {
        var secret = new NotificationSecret(CharacterId.New(), CharacterSecretId.New());
        var id = await AddForSecretAsync(_mira, secret);

        var stored = await Raw.Find(Builders<BsonDocument>.Filter.Empty).SingleAsync(Token);
        Assert.Equal("DateFixed", stored["kind"].AsString);
        Assert.True(stored["actualKind"].IsBsonNull);
        Assert.Equal(secret.CharacterId.Value, stored["sessionId"].AsGuid);

        var found = Assert.Single((await _repository.ListInCampaignsAsync(_mira, [_campaign], [id], [], 40, Token)).Notifications);
        Assert.Equal((id, NotificationKind.SecretReleased, null, secret), (found.Id, found.Kind, found.SessionId, found.Secret));
    }

    [Fact]
    public async Task ReadingTheStandInSessionLeavesTheNotificationOfASecretUnread()
    {
        var secret = new NotificationSecret(CharacterId.New(), CharacterSecretId.New());
        var id = await AddForSecretAsync(_mira, secret);

        await _repository.MarkReadAsync(_mira, null, SessionId.From(secret.CharacterId.Value), [], Now, Token);
        Assert.Null(Assert.Single(await _repository.ListNewestAsync(_mira, 40, Token)).ReadAt);

        await _repository.MarkReadAsync(_mira, [id], null, [], Now, Token);
        Assert.NotNull(Assert.Single(await _repository.ListNewestAsync(_mira, 40, Token)).ReadAt);
    }

    [Fact]
    public async Task ShowsAndCountsOfTheSecretsOnlyTheReleasedOnes()
    {
        var secret = new NotificationSecret(CharacterId.New(), CharacterSecretId.New());
        var session = await AddAsync(_mira, SessionIn(_campaign), minute: 1);
        var released = await AddForSecretAsync(_mira, secret);
        var leftOver = await AddForSecretAsync(_mira, secret);
        await AddForSecretAsync(_tom, secret);

        Assert.Equivalent(
            new[] { released, leftOver },
            (await _repository.ListForSecretsAsync(_mira, [_campaign], Token)).Select(notification => notification.Id),
            strict: true);
        Assert.Empty(await _repository.ListForSecretsAsync(_mira, [CampaignId.New()], Token));

        var page = await _repository.ListInCampaignsAsync(_mira, [_campaign], [released], [], 40, Token);
        Assert.Equal([session, released], page.Notifications.Select(notification => notification.Id));
        Assert.Equal((2, 2), (page.TotalCount, page.UnreadCount));
    }

    [Fact]
    public async Task TheIndexOfTheSecretsHoldsNoOtherNotification()
    {
        await new NotificationIndexes().CreateAsync(_database, Token);
        var secret = new NotificationSecret(CharacterId.New(), CharacterSecretId.New());
        await AddAsync(_mira, SessionIn(_campaign));
        await AddForSecretAsync(_mira, secret);

        var all = await Raw.Find(Builders<BsonDocument>.Filter.Empty, new FindOptions { Hint = "secret" }).ToListAsync(Token);
        Assert.Equal(secret.CharacterSecretId.Value, Assert.Single(all)["secretId"].AsGuid);

        var plan = await _database.RunCommandAsync<BsonDocument>(
            new BsonDocument("explain", new BsonDocument
            {
                { "find", NotificationDocument.CollectionName },
                {
                    "filter", new BsonDocument("secretId", new BsonDocument("$in", new BsonArray
                    {
                        new BsonBinaryData(secret.CharacterSecretId.Value, GuidRepresentation.Standard),
                        new BsonBinaryData(Guid.CreateVersion7(), GuidRepresentation.Standard),
                    }))
                },
            }),
            cancellationToken: Token);
        Assert.Contains("\"indexName\" : \"secret\"", plan["queryPlanner"]["winningPlan"].ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task RemovesTheNotificationsOfSecretsForGood()
    {
        var character = CharacterId.New();
        var (gone, kept) = (
            new NotificationSecret(character, CharacterSecretId.New()), new NotificationSecret(character, CharacterSecretId.New()));
        var deleted = await AddForSecretAsync(_mira, gone);
        await AddForSecretAsync(_tom, gone);
        await _repository.DeleteAsync(_mira, [deleted], [], Now, Token);
        var other = await AddForSecretAsync(_mira, kept);
        var session = await AddAsync(_mira, SessionIn(_campaign), minute: 1);

        await _repository.RemoveForSecretsAsync([gone.CharacterSecretId], Token);

        Assert.Empty(await _repository.RestoreAsync(_mira, [deleted], Token));
        Assert.Empty(await _repository.ListNewestAsync(_tom, 40, Token));
        Assert.Equal(
            [session, other], (await _repository.ListNewestAsync(_mira, 40, Token)).Select(notification => notification.Id));
    }

    private static Session SessionIn(CampaignId campaign) => Session.Create(campaign, "Session 1", null, Now);

    private async Task<NotificationId> AddAsync(
        UserId recipient, Session session, int minute = 0, NotificationKind kind = NotificationKind.SessionMoved)
    {
        var notification = Notification.Create(
            recipient, kind, session, UserId.New(), null, Now + Duration.FromMinutes(minute));
        await _repository.AddAsync([notification], Token);

        return notification.Id;
    }

    private async Task<NotificationId> AddForSecretAsync(UserId recipient, NotificationSecret secret)
    {
        var notification = Notification.CreateForSecret(recipient, _campaign, secret, UserId.New(), Now);
        await _repository.AddAsync([notification], Token);

        return notification.Id;
    }
}
