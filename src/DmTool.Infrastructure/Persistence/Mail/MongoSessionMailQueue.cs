using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed class MongoSessionMailQueue(IMongoDatabase database, IClock clock) : ISessionMailQueue
{
    private readonly IMongoCollection<SessionMailDocument> _mails =
        database.GetCollection<SessionMailDocument>(SessionMailDocument.CollectionName);

    private static UpdateDefinitionBuilder<SessionMailDocument> Update => Builders<SessionMailDocument>.Update;

    public Task AddAsync(
        SessionId session,
        IReadOnlyCollection<UserId> recipients,
        SessionSnapshot before,
        Instant dueAt,
        CancellationToken cancellationToken)
    {
        var added = Changed(dueAt)
            .SetOnInsert(mail => mail.Before, SessionSnapshotDocument.From(before))
            .SetOnInsert(mail => mail.CreatedAt, clock.GetCurrentInstant());

        return _mails.BulkWriteAsync(
            recipients.Select(recipient => new UpdateOneModel<SessionMailDocument>(
                WithKey(new SessionMailKey(session, recipient)), added)
            {
                IsUpsert = true,
            }),
            new BulkWriteOptions { IsOrdered = false },
            cancellationToken);
    }

    public Task PostponeAsync(SessionId session, Instant dueAt, CancellationToken cancellationToken) =>
        _mails.UpdateManyAsync(
            mail => mail.Id.SessionId == session, Changed(dueAt), cancellationToken: cancellationToken);

    public Task RemoveAsync(SessionId session, UserId recipient, CancellationToken cancellationToken) =>
        _mails.DeleteOneAsync(WithKey(new SessionMailKey(session, recipient)), cancellationToken);

    public async Task<PendingSessionMail?> ClaimDueAsync(Duration lease, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();
        var claimed = await _mails.FindOneAndUpdateAsync<SessionMailDocument>(
            mail => mail.DueAt <= now,
            Update.Set(mail => mail.DueAt, now + lease),
            new FindOneAndUpdateOptions<SessionMailDocument>
            {
                Sort = Builders<SessionMailDocument>.Sort.Ascending(mail => mail.DueAt),
                ReturnDocument = ReturnDocument.After,
            },
            cancellationToken);

        return claimed?.ToPending();
    }

    public async Task SettleAsync(
        PendingSessionMail claimed, SessionSnapshot announced, CancellationToken cancellationToken)
    {
        var mail = WithKey(new SessionMailKey(claimed.SessionId, claimed.RecipientId));
        var revision = claimed.Revision;
        var settled = await _mails.DeleteOneAsync(
            mail & Builders<SessionMailDocument>.Filter.Where(found => found.Revision == revision), cancellationToken);

        if (settled.DeletedCount == 0)
        {
            await _mails.UpdateOneAsync(
                mail,
                Update.Set(found => found.Before, SessionSnapshotDocument.From(announced)),
                cancellationToken: cancellationToken);
        }
    }

    private static UpdateDefinition<SessionMailDocument> Changed(Instant dueAt) =>
        Update.Set(mail => mail.DueAt, dueAt).Set(mail => mail.Revision, Guid.NewGuid());

    private static FilterDefinition<SessionMailDocument> WithKey(SessionMailKey key) =>
        Builders<SessionMailDocument>.Filter.Where(mail => mail.Id == key);
}
