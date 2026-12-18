using Mediator;

namespace DmTool.Application.Notifications.Queries.ListMyNotifications;

public sealed record ListMyNotificationsQuery : IQuery<IReadOnlyList<NotificationResponse>>;
