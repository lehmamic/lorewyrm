using Mediator;

namespace DmTool.Application.Notifications.Queries.GetNotificationCenter;

public sealed record GetNotificationCenterQuery(int Count) : IQuery<NotificationCenterResponse>
{
    public const int MaxCount = 1000;
}
