using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Notifications.Queries.GetNotificationCenter;

[AllowWithoutResourceAuthorization("Lists only the notifications of the caller.")]
public sealed class GetNotificationCenterQueryHandler(NotificationResponses responses)
    : IQueryHandler<GetNotificationCenterQuery, NotificationCenterResponse>
{
    public async ValueTask<NotificationCenterResponse> Handle(
        GetNotificationCenterQuery query, CancellationToken cancellationToken) =>
        await responses.GetCenterAsync(
            Math.Clamp(query.Count, 1, GetNotificationCenterQuery.MaxCount), cancellationToken);
}
