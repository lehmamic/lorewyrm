namespace DmTool.Application.Notifications;

public sealed record NotificationCenterResponse(
    IReadOnlyList<NotificationResponse> Notifications, int TotalCount, int UnreadCount);
