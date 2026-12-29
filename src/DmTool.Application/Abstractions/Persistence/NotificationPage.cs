using DmTool.Domain.Notifications;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record NotificationPage(IReadOnlyList<Notification> Notifications, int TotalCount, int UnreadCount);
