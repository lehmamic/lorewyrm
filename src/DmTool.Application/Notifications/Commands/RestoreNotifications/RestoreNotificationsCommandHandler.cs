using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Notifications;
using Mediator;

namespace DmTool.Application.Notifications.Commands.RestoreNotifications;

[AllowWithoutResourceAuthorization("Restores only the notifications of the caller.")]
public sealed class RestoreNotificationsCommandHandler(
    INotificationRepository notifications, ICurrentUser currentUser)
    : ICommandHandler<RestoreNotificationsCommand, IReadOnlyList<NotificationId>>
{
    public async ValueTask<IReadOnlyList<NotificationId>> Handle(
        RestoreNotificationsCommand command, CancellationToken cancellationToken) =>
        await notifications.RestoreAsync(currentUser.Id, command.Ids, cancellationToken);
}
