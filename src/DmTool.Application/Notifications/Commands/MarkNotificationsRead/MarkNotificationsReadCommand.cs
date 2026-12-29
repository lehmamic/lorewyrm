using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Notifications.Commands.MarkNotificationsRead;

public sealed record MarkNotificationsReadCommand(IReadOnlyList<NotificationId>? Ids, SessionId? SessionId = null)
    : ICommand<IReadOnlyList<NotificationResponse>>;
