using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Notifications.Queries.ListMyNotifications;

[AllowWithoutResourceAuthorization("Lists only the notifications of the caller.")]
public sealed class ListMyNotificationsQueryHandler(
    NotificationResponses responses)
    : IQueryHandler<ListMyNotificationsQuery, IReadOnlyList<NotificationResponse>>
{
    public async ValueTask<IReadOnlyList<NotificationResponse>> Handle(
        ListMyNotificationsQuery query, CancellationToken cancellationToken)
    {
        return await responses.ListMineAsync(cancellationToken);
    }
}
