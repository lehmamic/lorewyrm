using DmTool.Domain.Notifications;
using Mediator;

namespace DmTool.Application.Notifications.Commands.MarkNotificationsRead;

public sealed record MarkNotificationsReadCommand(IReadOnlyList<NotificationId>? Ids)
    : ICommand<IReadOnlyList<NotificationResponse>>;
