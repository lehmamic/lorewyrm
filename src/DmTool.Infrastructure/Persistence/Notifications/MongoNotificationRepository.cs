using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Notifications;

internal sealed class MongoNotificationRepository(IMongoDatabase database) : INotificationRepository
{
    private readonly IMongoCollection<NotificationDocument> _notifications =
        database.GetCollection<NotificationDocument>(NotificationDocument.CollectionName);

    private static FilterDefinitionBuilder<NotificationDocument> Filters => Builders<NotificationDocument>.Filter;

    public Task<IReadOnlyList<Notification>> ListNewestAsync(
        UserId recipient, int count, CancellationToken cancellationToken) =>
        NewestAsync(LiveOf(recipient), count, cancellationToken);

    public async Task<NotificationPage> ListInCampaignsAsync(
        UserId recipient,
        IReadOnlyCollection<CampaignId> campaigns,
        IReadOnlyCollection<NotificationId> releasedSecrets,
        IReadOnlyCollection<NotificationId> retracted,
        int count,
        CancellationToken cancellationToken)
    {
        var found = LiveIn(recipient, campaigns)
                    & Filters.Nin(notification => notification.Id, retracted)
                    & (Filters.Where(notification => notification.SecretId == null)
                       | Filters.In(notification => notification.Id, releasedSecrets));
        var total = await _notifications.CountDocumentsAsync(found, cancellationToken: cancellationToken);
        var unread = await _notifications.CountDocumentsAsync(
            found & Filters.Where(notification => notification.ReadAt == null), cancellationToken: cancellationToken);

        return new NotificationPage(await NewestAsync(found, count, cancellationToken), (int)total, (int)unread);
    }

    public async Task<IReadOnlyList<Notification>> ListForSecretsAsync(
        UserId recipient, IReadOnlyCollection<CampaignId> campaigns, CancellationToken cancellationToken)
    {
        var documents = await _notifications
            .Find(LiveIn(recipient, campaigns) & Filters.Where(notification => notification.SecretId != null))
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToNotification())];
    }

    public async Task<IReadOnlyList<Notification>> ListForSessionsAsync(
        UserId recipient, CancellationToken cancellationToken)
    {
        var documents = await _notifications
            .Find(notification => notification.RecipientId == recipient && notification.SecretId == null)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToNotification())];
    }

    public Task AddAsync(IReadOnlyCollection<Notification> notifications, CancellationToken cancellationToken) =>
        _notifications.InsertManyAsync(
            notifications.Select(NotificationDocument.From), cancellationToken: cancellationToken);

    public Task MarkReadAsync(
        UserId recipient,
        IReadOnlyCollection<NotificationId>? ids,
        SessionId? session,
        IReadOnlyCollection<NotificationId> except,
        Instant now,
        CancellationToken cancellationToken)
    {
        var unread = Filters.Where(notification => notification.RecipientId == recipient && notification.ReadAt == null)
                     & Filters.Nin(notification => notification.Id, except);

        if (ids is not null)
        {
            unread &= Filters.In(notification => notification.Id, ids);
        }

        if (session is { } sessionId)
        {
            unread &= Filters.Where(notification => notification.SessionId == sessionId && notification.SecretId == null);
        }

        return _notifications.UpdateManyAsync(
            unread,
            Builders<NotificationDocument>.Update.Set(notification => notification.ReadAt, now),
            cancellationToken: cancellationToken);
    }

    public Task<IReadOnlyList<NotificationId>> DeleteAsync(
        UserId recipient,
        IReadOnlyCollection<NotificationId>? ids,
        IReadOnlyCollection<NotificationId> except,
        Instant now,
        CancellationToken cancellationToken) =>
        SetDeletedAsync(
            ids is null
                ? LiveOf(recipient) & Filters.Nin(notification => notification.Id, except)
                : LiveOf(recipient) & Filters.In(notification => notification.Id, ids),
            now,
            cancellationToken);

    public Task<IReadOnlyList<NotificationId>> RestoreAsync(
        UserId recipient, IReadOnlyCollection<NotificationId> ids, CancellationToken cancellationToken) =>
        SetDeletedAsync(
            Filters.Where(notification => notification.RecipientId == recipient && notification.DeletedAt != null)
            & Filters.In(notification => notification.Id, ids),
            null,
            cancellationToken);

    public Task RemoveCancellationsAsync(SessionId session, Instant since, CancellationToken cancellationToken) =>
        _notifications.DeleteManyAsync(
            notification => notification.SessionId == session
                            && notification.ActualKind == NotificationKind.SessionCancelled
                            && notification.CreatedAt >= since,
            cancellationToken);

    public Task RemoveForSecretsAsync(
        IReadOnlyCollection<CharacterSecretId> secrets, CancellationToken cancellationToken) =>
        _notifications.DeleteManyAsync(
            Filters.In(notification => notification.SecretId, secrets.Select(id => (CharacterSecretId?)id)), cancellationToken);

    private static FilterDefinition<NotificationDocument> LiveOf(UserId recipient) =>
        Filters.Where(notification => notification.RecipientId == recipient && notification.DeletedAt == null);

    private static FilterDefinition<NotificationDocument> LiveIn(
        UserId recipient, IReadOnlyCollection<CampaignId> campaigns) =>
        LiveOf(recipient) & Filters.In(notification => notification.CampaignId, campaigns);

    private async Task<IReadOnlyList<Notification>> NewestAsync(
        FilterDefinition<NotificationDocument> filter, int count, CancellationToken cancellationToken)
    {
        var documents = await _notifications
            .Find(filter)
            .SortByDescending(notification => notification.CreatedAt)
            .Limit(count)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToNotification())];
    }

    private async Task<IReadOnlyList<NotificationId>> SetDeletedAsync(
        FilterDefinition<NotificationDocument> filter, Instant? deletedAt, CancellationToken cancellationToken)
    {
        var changed = await _notifications.Find(filter)
            .Project(notification => notification.Id)
            .ToListAsync(cancellationToken);

        if (changed.Count > 0)
        {
            await _notifications.UpdateManyAsync(
                Filters.In(notification => notification.Id, changed),
                Builders<NotificationDocument>.Update.Set(notification => notification.DeletedAt, deletedAt),
                cancellationToken: cancellationToken);
        }

        return changed;
    }
}
