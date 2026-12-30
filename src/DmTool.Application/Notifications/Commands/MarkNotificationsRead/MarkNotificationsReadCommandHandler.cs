using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Notifications.Commands.MarkNotificationsRead;

[AllowWithoutResourceAuthorization("Marks only the notifications of the caller.")]
public sealed class MarkNotificationsReadCommandHandler(
    INotificationRepository notifications,
    RetractedNotifications retracted,
    NotificationResponses responses,
    ICurrentUser currentUser,
    IClock clock)
    : ICommandHandler<MarkNotificationsReadCommand, IReadOnlyList<NotificationResponse>>
{
    public async ValueTask<IReadOnlyList<NotificationResponse>> Handle(
        MarkNotificationsReadCommand command, CancellationToken cancellationToken)
    {
        await notifications.MarkReadAsync(
            currentUser.Id,
            command.Ids,
            command.SessionId,
            command.Ids is null ? await retracted.ListMineAsync(cancellationToken) : [],
            clock.GetCurrentInstant(),
            cancellationToken);

        return await responses.ListMineAsync(cancellationToken);
    }
}
