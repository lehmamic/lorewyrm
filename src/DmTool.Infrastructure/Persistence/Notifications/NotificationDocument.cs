using DmTool.Domain.Campaigns;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Notifications;

internal sealed record NotificationDocument(
    NotificationId Id,
    UserId RecipientId,
    NotificationKind Kind,
    CampaignId CampaignId,
    SessionId SessionId,
    UserId ActorId,
    LocalDateTime? Date,
    Instant CreatedAt,
    Instant? ReadAt)
{
    public const string CollectionName = "notifications";

    public static NotificationDocument From(Notification notification) =>
        new(
            notification.Id,
            notification.RecipientId,
            notification.Kind,
            notification.CampaignId,
            notification.SessionId,
            notification.ActorId,
            notification.Date,
            notification.CreatedAt,
            notification.ReadAt);

    public Notification ToNotification() =>
        new(Id, RecipientId, Kind, CampaignId, SessionId, ActorId, Date, CreatedAt, ReadAt);
}
