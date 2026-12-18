using DmTool.Application.Notifications;
using DmTool.Domain.Notifications;
using DmTool.Server.GraphQL.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Notifications;

[GraphQLName("Notification")]
public sealed record NotificationModel(
    [property: ID("Notification")] NotificationId Id,
    NotificationKind Kind,
    SessionCampaignModel Campaign,
    NotificationSessionModel Session,
    string? ActorName,
    LocalDateTime? Date,
    Instant CreatedAt,
    bool IsRead)
{
    public static NotificationModel From(NotificationResponse notification) =>
        new(
            NotificationId.From(notification.Id),
            notification.Kind,
            SessionCampaignModel.From(notification.Campaign),
            NotificationSessionModel.From(notification.Session),
            notification.ActorName,
            notification.Date,
            notification.CreatedAt,
            notification.ReadAt is not null);
}
