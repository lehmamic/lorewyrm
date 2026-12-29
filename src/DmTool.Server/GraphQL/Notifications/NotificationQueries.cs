using DmTool.Application.Notifications.Queries.GetNotificationCenter;
using DmTool.Application.Notifications.Queries.ListMyNotifications;
using Mediator;

namespace DmTool.Server.GraphQL.Notifications;

[ExtendObjectType<Query>]
internal static partial class NotificationQueries
{
    [GraphQLDescription("The notifications of the viewer, as many of the newest as asked for, and how many there are in all.")]
    public static async Task<NotificationCenterModel> GetNotificationCenterAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken, int count = 30) =>
        NotificationCenterModel.From(await mediator.Send(new GetNotificationCenterQuery(count), cancellationToken));

    [GraphQLDeprecated("Use notificationCenter. Cancelled and deleted sessions are missing here.")]
    [GraphQLDescription("The newest notifications of the viewer, newest first.")]
    public static async Task<IReadOnlyList<NotificationModel>> GetMyNotificationsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListMyNotificationsQuery(), cancellationToken)).Select(NotificationModel.From)];
}
