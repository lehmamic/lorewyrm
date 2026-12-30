using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Notifications;
using Mediator;
using NodaTime;

namespace DmTool.Application.Notifications.Commands.DeleteNotifications;

[AllowWithoutResourceAuthorization("Deletes only the notifications of the caller.")]
public sealed class DeleteNotificationsCommandHandler(
    INotificationRepository notifications, RetractedNotifications retracted, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<DeleteNotificationsCommand, IReadOnlyList<NotificationId>>
{
    public async ValueTask<IReadOnlyList<NotificationId>> Handle(
        DeleteNotificationsCommand command, CancellationToken cancellationToken) =>
        await notifications.DeleteAsync(
            currentUser.Id,
            command.Ids,
            command.Ids is null ? await retracted.ListMineAsync(cancellationToken) : [],
            clock.GetCurrentInstant(),
            cancellationToken);
}
