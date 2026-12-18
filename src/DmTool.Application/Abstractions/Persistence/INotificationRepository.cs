using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface INotificationRepository
{
    Task<IReadOnlyList<Notification>> ListNewestAsync(UserId recipient, int count, CancellationToken cancellationToken);

    Task AddAsync(IReadOnlyCollection<Notification> notifications, CancellationToken cancellationToken);

    Task MarkReadAsync(
        UserId recipient, IReadOnlyCollection<NotificationId>? ids, Instant now, CancellationToken cancellationToken);
}
