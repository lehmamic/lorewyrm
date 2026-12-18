using DmTool.Application.Notifications.Commands.MarkNotificationsRead;
using DmTool.Domain.Notifications;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Notifications;

[MutationType]
internal static partial class NotificationMutations
{
    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "notifications")]
    [GraphQLDescription("Marks the given notifications of the viewer as read, or all of them without ids.")]
    public static async Task<IReadOnlyList<NotificationModel>> MarkNotificationsReadAsync(
        [ID("Notification")] IReadOnlyList<NotificationId>? ids,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        [
            .. (await mediator.Send(new MarkNotificationsReadCommand(ids), cancellationToken))
            .Select(NotificationModel.From),
        ];
}
