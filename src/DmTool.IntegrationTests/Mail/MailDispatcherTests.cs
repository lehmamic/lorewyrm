using DmTool.Application.Abstractions.Mail;
using DmTool.Infrastructure.Mail;
using DmTool.Infrastructure.Persistence.Mail;
using DmTool.IntegrationTests.Persistence;
using DmTool.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Mail;

public sealed class MailDispatcherTests : IClassFixture<MongoFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly MutableClock _clock = new(Instant.FromUtc(2026, 12, 18, 12, 0));
    private readonly RecordingMailTransport _transport = new();
    private readonly IMongoDatabase _database;
    private readonly MongoMailOutbox _outbox;

    public MailDispatcherTests(MongoFixture mongo)
    {
        _database = mongo.NewDatabase();
        _outbox = new MongoMailOutbox(_database, _clock);
    }

    [Fact]
    public async Task SendsAQueuedMailAndRemovesIt()
    {
        var mail = new MailMessage(
            "ada@example.org", "Hello", "Text", "<p>Html</p>", new MailCalendar(CalendarMethod.Request, "BEGIN:VCALENDAR\r\n"));
        await _outbox.EnqueueAsync(mail, Token);

        await Dispatcher().DispatchDueAsync(Token);
        await Dispatcher().DispatchDueAsync(Token);

        Assert.Equal(mail, Assert.Single(_transport.Sent));
        Assert.Equal(0, await PendingAsync());
    }

    [Fact]
    public async Task RetriesWithAGrowingDelay()
    {
        await EnqueueAsync("ada@example.org");
        _transport.Fail = true;

        await Dispatcher().DispatchDueAsync(Token);
        _clock.Advance(Duration.FromMinutes(2) - Duration.FromSeconds(1));
        await Dispatcher().DispatchDueAsync(Token);
        Assert.Equal(1, _transport.Attempts);

        _clock.Advance(Duration.FromSeconds(1));
        await Dispatcher().DispatchDueAsync(Token);
        Assert.Equal(2, _transport.Attempts);

        _clock.Advance(Duration.FromMinutes(3));
        await Dispatcher().DispatchDueAsync(Token);
        Assert.Equal(2, _transport.Attempts);

        _transport.Fail = false;
        _clock.Advance(Duration.FromMinutes(1));
        await Dispatcher().DispatchDueAsync(Token);
        Assert.Single(_transport.Sent);
    }

    [Fact]
    public async Task GivesUpAfterTheLastAttempt()
    {
        await EnqueueAsync("ada@example.org");
        _transport.Fail = true;

        for (var attempt = 1; attempt <= MailDispatcher.MaxAttempts; attempt++)
        {
            Assert.Equal(1, await PendingAsync());
            await Dispatcher().DispatchDueAsync(Token);
            _clock.Advance(Duration.FromDays(1));
        }

        Assert.Equal(MailDispatcher.MaxAttempts, _transport.Attempts);
        Assert.Equal(0, await PendingAsync());
    }

    [Fact]
    public async Task TwoReplicasSendEveryMailOnce()
    {
        string[] recipients = [.. Enumerable.Range(0, 30).Select(index => $"guest{index:00}@example.org")];
        foreach (var recipient in recipients)
        {
            await EnqueueAsync(recipient);
        }

        await Task.WhenAll(Dispatcher().DispatchDueAsync(Token), Dispatcher().DispatchDueAsync(Token));

        Assert.Equal(recipients, _transport.Sent.Select(mail => mail.To).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task PicksUpAMailWhoseLeaseExpired()
    {
        await EnqueueAsync("ada@example.org");
        Assert.NotNull(await _outbox.ClaimDueAsync(MailDispatcher.Lease, Token));

        await Dispatcher().DispatchDueAsync(Token);
        Assert.Empty(_transport.Sent);

        _clock.Advance(MailDispatcher.Lease);
        await Dispatcher().DispatchDueAsync(Token);
        Assert.Single(_transport.Sent);
    }

    [Fact]
    public async Task CreatesTheIndexes()
    {
        await new OutgoingMailIndexes().CreateAsync(_database, Token);

        var indexes = await (await Mails.Indexes.ListAsync(Token)).ToListAsync(Token);
        Assert.Equal(["_id_", "created_ttl", "next_attempt"], indexes.Select(index => index["name"].AsString).Order(StringComparer.Ordinal));
    }

    private IMongoCollection<OutgoingMailDocument> Mails =>
        _database.GetCollection<OutgoingMailDocument>(OutgoingMailDocument.CollectionName);

    private MailDispatcher Dispatcher() => new(_outbox, _transport, NullLogger<MailDispatcher>.Instance);

    private Task EnqueueAsync(string to) =>
        _outbox.EnqueueAsync(new MailMessage(to, "Hello", "Text", "<p>Html</p>"), Token);

    private Task<long> PendingAsync() => Mails.CountDocumentsAsync(_ => true, cancellationToken: Token);
}
