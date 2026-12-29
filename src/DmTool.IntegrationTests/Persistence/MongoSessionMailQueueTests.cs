using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Mail;
using DmTool.Testing;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoSessionMailQueueTests : IClassFixture<MongoFixture>
{
    private static readonly Duration Quiet = Duration.FromMinutes(5);
    private static readonly Duration Lease = Duration.FromMinutes(5);
    private static readonly LocalDateTime Friday = new(2026, 12, 4, 19, 0);

    private static readonly SessionSnapshot Scheduled = new(
        SessionPresence.Live,
        SessionStatus.Scheduled,
        Friday,
        new HashSet<DateProposalId> { DateProposalId.New() },
        Instant.FromUtc(2026, 12, 1, 8, 0));

    private readonly MutableClock _clock = new(Instant.FromUtc(2026, 12, 1, 9, 0));
    private readonly SessionId _session = SessionId.New();
    private readonly UserId _mira = UserId.New();
    private readonly UserId _tom = UserId.New();
    private readonly IMongoDatabase _database;
    private readonly MongoSessionMailQueue _queue;

    public MongoSessionMailQueueTests(MongoFixture mongo)
    {
        _database = mongo.NewDatabase();
        _queue = new MongoSessionMailQueue(_database, _clock);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task KeepsTheFirstStateAndWaitsAfterTheLastChange()
    {
        await AddAsync(Scheduled, _mira);
        _clock.Advance(Duration.FromMinutes(4));
        await AddAsync(SessionSnapshot.New, _mira);

        _clock.Advance(Duration.FromMinutes(4));
        Assert.Null(await _queue.ClaimDueAsync(Lease, Token));

        _clock.Advance(Duration.FromMinutes(1));
        var due = await _queue.ClaimDueAsync(Lease, Token);

        Assert.Equal((_session, _mira), (due!.SessionId, due.RecipientId));
        Assert.Equal(
            (Scheduled.Presence, Scheduled.Status, Scheduled.Date, Scheduled.PollCancelledAt),
            (due.Before.Presence, due.Before.Status, due.Before.Date, due.Before.PollCancelledAt));
        Assert.Equal(Scheduled.ProposalIds, due.Before.ProposalIds);
    }

    [Fact]
    public async Task PostponesOnlyWhatIsPending()
    {
        await _queue.PostponeAsync(_session, _clock.Now, Token);
        Assert.Null(await _queue.ClaimDueAsync(Lease, Token));

        await AddAsync(Scheduled, _mira);
        await _queue.PostponeAsync(_session, _clock.Now + Quiet + Quiet, Token);

        _clock.Advance(Quiet);
        Assert.Null(await _queue.ClaimDueAsync(Lease, Token));
        _clock.Advance(Quiet);
        Assert.NotNull(await _queue.ClaimDueAsync(Lease, Token));
    }

    [Fact]
    public async Task RemovesTheMailOfOneRecipientOfOneSession()
    {
        var other = SessionId.New();
        await AddAsync(Scheduled, _mira, _tom);
        await _queue.AddAsync(other, [_mira], Scheduled, _clock.Now + Quiet, Token);

        await _queue.RemoveAsync(_session, _mira, Token);

        _clock.Advance(Quiet);
        var left = new[] { await _queue.ClaimDueAsync(Lease, Token), await _queue.ClaimDueAsync(Lease, Token) };
        Assert.Equivalent(
            new[] { (_session, _tom), (other, _mira) }, left.Select(mail => (mail!.SessionId, mail.RecipientId)), strict: true);
        Assert.Null(await _queue.ClaimDueAsync(Lease, Token));
    }

    [Fact]
    public async Task AClaimedMailComesBackWhenItsLeaseExpires()
    {
        await AddAsync(Scheduled, _mira);
        _clock.Advance(Quiet);

        Assert.NotNull(await _queue.ClaimDueAsync(Lease, Token));
        Assert.Null(await _queue.ClaimDueAsync(Lease, Token));

        _clock.Advance(Lease);
        Assert.NotNull(await _queue.ClaimDueAsync(Lease, Token));
    }

    [Fact]
    public async Task ASettledMailIsGone()
    {
        await AddAsync(Scheduled, _mira);
        _clock.Advance(Quiet);
        var claimed = await _queue.ClaimDueAsync(Lease, Token);

        await _queue.SettleAsync(claimed!, Scheduled, Token);

        _clock.Advance(Lease);
        Assert.Null(await _queue.ClaimDueAsync(Lease, Token));
    }

    [Fact]
    public async Task AChangeWhileTheMailWasWrittenStartsFromWhatTheMailSaid()
    {
        await AddAsync(SessionSnapshot.New, _mira);
        _clock.Advance(Quiet);
        var claimed = await _queue.ClaimDueAsync(Lease, Token);
        await AddAsync(SessionSnapshot.New, _mira);

        await _queue.SettleAsync(claimed!, Scheduled, Token);

        _clock.Advance(Quiet);
        Assert.Equal(Friday, (await _queue.ClaimDueAsync(Lease, Token))!.Before.Date);
    }

    [Fact]
    public async Task ParallelChangesAndReplicasGiveEveryRecipientOneMail()
    {
        await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => AddAsync(Scheduled, _mira, _tom)));
        _clock.Advance(Quiet);

        var claims = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => _queue.ClaimDueAsync(Lease, Token)));

        Assert.Equivalent(new[] { _mira, _tom }, claims.OfType<PendingSessionMail>().Select(mail => mail.RecipientId), strict: true);
    }

    [Fact]
    public async Task CreatesTheIndexes()
    {
        await new SessionMailIndexes().CreateAsync(_database, Token);

        var indexes = await (await _database.GetCollection<SessionMailDocument>(SessionMailDocument.CollectionName)
            .Indexes.ListAsync(Token)).ToListAsync(Token);
        Assert.Equal(["_id_", "created_ttl", "due", "session"], indexes.Select(index => index["name"].AsString).Order(StringComparer.Ordinal));
        Assert.Equal(604800, indexes.Single(index => index["name"] == "created_ttl")["expireAfterSeconds"].ToInt32());
    }

    private Task AddAsync(SessionSnapshot before, params UserId[] recipients) =>
        _queue.AddAsync(_session, recipients, before, _clock.Now + Quiet, Token);
}
