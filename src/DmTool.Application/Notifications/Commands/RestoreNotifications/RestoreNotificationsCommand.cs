using DmTool.Domain.Notifications;
using Mediator;

namespace DmTool.Application.Notifications.Commands.RestoreNotifications;

public sealed record RestoreNotificationsCommand(IReadOnlyList<NotificationId> Ids) : ICommand<IReadOnlyList<NotificationId>>;
