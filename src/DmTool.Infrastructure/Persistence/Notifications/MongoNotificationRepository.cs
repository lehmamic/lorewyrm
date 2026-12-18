using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Notifications;

internal sealed class MongoNotificationRepository(IMongoDatabase database) : INotificationRepository
{
    private readonly IMongoCollection<NotificationDocument> _notifications =
        database.GetCollection<NotificationDocument>(NotificationDocument.CollectionName);

    public async Task<IReadOnlyList<Notification>> ListNewestAsync(
        UserId recipient, int count, CancellationToken cancellationToken)
    {
        var documents = await _notifications
            .Find(notification => notification.RecipientId == recipient)
            .SortByDescending(notification => notification.CreatedAt)
            .Limit(count)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToNotification())];
    }

    public Task AddAsync(IReadOnlyCollection<Notification> notifications, CancellationToken cancellationToken) =>
        _notifications.InsertManyAsync(
            notifications.Select(NotificationDocument.From), cancellationToken: cancellationToken);

    public Task MarkReadAsync(
        UserId recipient, IReadOnlyCollection<NotificationId>? ids, Instant now, CancellationToken cancellationToken)
    {
        var filters = Builders<NotificationDocument>.Filter;
        var unread = filters.Where(notification => notification.RecipientId == recipient && notification.ReadAt == null);

        return _notifications.UpdateManyAsync(
            ids is null ? unread : unread & filters.Where(notification => ids.Contains(notification.Id)),
            Builders<NotificationDocument>.Update.Set(notification => notification.ReadAt, now),
            cancellationToken: cancellationToken);
    }
}
