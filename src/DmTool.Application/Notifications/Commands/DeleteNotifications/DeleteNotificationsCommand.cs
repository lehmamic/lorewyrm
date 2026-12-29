using DmTool.Domain.Notifications;
using Mediator;

namespace DmTool.Application.Notifications.Commands.DeleteNotifications;

public sealed record DeleteNotificationsCommand(IReadOnlyList<NotificationId>? Ids) : ICommand<IReadOnlyList<NotificationId>>;
