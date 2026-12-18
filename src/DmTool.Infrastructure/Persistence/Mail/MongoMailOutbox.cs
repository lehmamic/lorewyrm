using DmTool.Application.Abstractions.Mail;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed class MongoMailOutbox(IMongoDatabase database, IClock clock) : IMailOutbox
{
    private readonly IMongoCollection<OutgoingMailDocument> _mails =
        database.GetCollection<OutgoingMailDocument>(OutgoingMailDocument.CollectionName);

    public Task EnqueueAsync(MailMessage message, CancellationToken cancellationToken) =>
        _mails.InsertOneAsync(
            OutgoingMailDocument.From(message, clock.GetCurrentInstant()), cancellationToken: cancellationToken);

    public async Task<OutgoingMailDocument?> ClaimDueAsync(Duration lease, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();

        return await _mails.FindOneAndUpdateAsync<OutgoingMailDocument>(
            mail => mail.NextAttemptAt <= now,
            Builders<OutgoingMailDocument>.Update
                .Set(mail => mail.NextAttemptAt, now + lease)
                .Inc(mail => mail.Attempts, 1),
            new FindOneAndUpdateOptions<OutgoingMailDocument>
            {
                Sort = Builders<OutgoingMailDocument>.Sort.Ascending(mail => mail.NextAttemptAt),
                ReturnDocument = ReturnDocument.After,
            },
            cancellationToken);
    }

    public Task RetryAfterAsync(Guid id, Duration delay, CancellationToken cancellationToken) =>
        _mails.UpdateOneAsync(
            mail => mail.Id == id,
            Builders<OutgoingMailDocument>.Update.Set(mail => mail.NextAttemptAt, clock.GetCurrentInstant() + delay),
            cancellationToken: cancellationToken);

    public Task RemoveAsync(Guid id, CancellationToken cancellationToken) =>
        _mails.DeleteOneAsync(mail => mail.Id == id, cancellationToken);
}
