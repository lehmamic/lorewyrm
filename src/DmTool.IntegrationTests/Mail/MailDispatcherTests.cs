using DmTool.Application.Abstractions.Mail;
using DmTool.Infrastructure.Mail;
using DmTool.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.IntegrationTests.Mail;

[Collection(MongoCollection.Name)]
public sealed class MailDispatcherTests(MongoFixture mongo) : IAsyncLifetime
{
    private readonly MutableClock _clock = new(Instant.FromUtc(2026, 12, 10, 12, 0));

    private readonly RecordingTransport _transport = new();

    public async ValueTask InitializeAsync() => await mongo.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task QueuedMailIsSentOnce()
    {
        await Outbox().EnqueueAsync(new MailMessage("ada@example.org", "Hello", "Body"), CancellationToken.None);

        await Dispatcher().DispatchDueAsync(CancellationToken.None);
        await Dispatcher().DispatchDueAsync(CancellationToken.None);

        Assert.Equal(["ada@example.org"], _transport.Sent);
        Assert.Equal(0, await PendingAsync());
    }

    [Fact]
    public async Task FailedMailIsRetriedLaterAndDroppedAfterTheLastAttempt()
    {
        await Outbox().EnqueueAsync(new MailMessage("ada@example.org", "Hello", "Body"), CancellationToken.None);
        _transport.Fail = true;

        await Dispatcher().DispatchDueAsync(CancellationToken.None);
        await Dispatcher().DispatchDueAsync(CancellationToken.None);

        Assert.Equal(1, _transport.Attempts);
        Assert.Equal(1, await PendingAsync());

        for (var attempt = 2; attempt <= MailDispatcher.MaxAttempts; attempt++)
        {
            _clock.Advance(Duration.FromDays(1));
            await Dispatcher().DispatchDueAsync(CancellationToken.None);
        }

        Assert.Equal(MailDispatcher.MaxAttempts, _transport.Attempts);
        Assert.Equal(0, await PendingAsync());
    }

    private MongoMailOutbox Outbox() => new(mongo.Database, _clock);

    private MailDispatcher Dispatcher() =>
        new(mongo.Database, _transport, _clock, NullLogger<MailDispatcher>.Instance);

    private Task<long> PendingAsync() =>
        mongo.Database.GetCollection<OutgoingMail>(MongoMailOutbox.CollectionName)
            .CountDocumentsAsync(FilterDefinition<OutgoingMail>.Empty);

    private sealed class RecordingTransport : IMailTransport
    {
        public bool Fail { get; set; }

        public int Attempts { get; private set; }

        public List<string> Sent { get; } = [];

        public Task SendAsync(OutgoingMail mail, CancellationToken cancellationToken)
        {
            Attempts++;

            if (Fail)
            {
                throw new IOException("SMTP server unreachable.");
            }

            Sent.Add(mail.To);
            return Task.CompletedTask;
        }
    }
}
