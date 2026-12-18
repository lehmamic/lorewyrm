using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemoryNotificationRepository : INotificationRepository
{
    private readonly List<Notification> _notifications = [];

    public IReadOnlyList<Notification> All => _notifications;

    public bool IsBroken { get; set; }

    public Task<IReadOnlyList<Notification>> ListNewestAsync(
        UserId recipient, int count, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Notification>>(
        [
            .. _notifications.Where(notification => notification.RecipientId == recipient)
                .OrderByDescending(notification => notification.CreatedAt).Take(count),
        ]);

    public Task AddAsync(IReadOnlyCollection<Notification> notifications, CancellationToken cancellationToken)
    {
        if (IsBroken)
        {
            throw new InvalidOperationException("The store is down.");
        }

        _notifications.AddRange(notifications);
        return Task.CompletedTask;
    }

    public Task MarkReadAsync(
        UserId recipient, IReadOnlyCollection<NotificationId>? ids, Instant now, CancellationToken cancellationToken)
    {
        for (var index = 0; index < _notifications.Count; index++)
        {
            var found = _notifications[index];

            if (found.RecipientId == recipient && (ids is null || ids.Contains(found.Id)))
            {
                _notifications[index] = new Notification(
                    found.Id, found.RecipientId, found.Kind, found.CampaignId, found.SessionId, found.ActorId,
                    found.Date, found.CreatedAt, now);
            }
        }

        return Task.CompletedTask;
    }
}
