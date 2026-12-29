using DmTool.Application.Notifications.Commands.DeleteNotifications;
using DmTool.Application.Notifications.Commands.MarkNotificationsRead;
using DmTool.Application.Notifications.Commands.RestoreNotifications;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Notifications;

[MutationType]
internal static partial class NotificationMutations
{
    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "notifications")]
    [GraphQLDescription("Marks the given notifications of the viewer as read, or those of a session, or all of them without both.")]
    public static async Task<IReadOnlyList<NotificationModel>> MarkNotificationsReadAsync(
        [ID("Notification")] IReadOnlyList<NotificationId>? ids,
        [ID("Session")] SessionId? sessionId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        [
            .. (await mediator.Send(new MarkNotificationsReadCommand(ids, sessionId), cancellationToken))
            .Select(NotificationModel.From),
        ];

    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "notificationIds")]
    [GraphQLDescription("Deletes the given notifications of the viewer, or all of them without ids, and returns which ones it deleted.")]
    [ID("Notification")]
    public static async Task<IReadOnlyList<NotificationId>> DeleteNotificationsAsync(
        [ID("Notification")] IReadOnlyList<NotificationId>? ids,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteNotificationsCommand(ids), cancellationToken);

    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "notificationIds")]
    [GraphQLDescription("Takes back that the viewer deleted these notifications and returns which ones are there again.")]
    [ID("Notification")]
    public static async Task<IReadOnlyList<NotificationId>> RestoreNotificationsAsync(
        [ID("Notification")] IReadOnlyList<NotificationId> ids,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        await mediator.Send(new RestoreNotificationsCommand(ids), cancellationToken);
}
