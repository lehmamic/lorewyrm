using DmTool.Application.Notifications.Queries.ListMyNotifications;
using Mediator;

namespace DmTool.Server.GraphQL.Notifications;

[ExtendObjectType<Query>]
internal static partial class NotificationQueries
{
    [GraphQLDescription("The newest notifications of the viewer, newest first.")]
    public static async Task<IReadOnlyList<NotificationModel>> GetMyNotificationsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListMyNotificationsQuery(), cancellationToken)).Select(NotificationModel.From)];
}
