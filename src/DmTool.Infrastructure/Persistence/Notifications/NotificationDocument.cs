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
    Instant? ReadAt,
    NotificationKind? ActualKind,
    Instant? DeletedAt)
{
    public const string CollectionName = "notifications";

    public static NotificationDocument From(Notification notification)
    {
        var known = KindForOldReplicas(notification.Kind);

        return new NotificationDocument(
            notification.Id,
            notification.RecipientId,
            known,
            notification.CampaignId,
            notification.SessionId,
            notification.ActorId,
            notification.Date,
            notification.CreatedAt,
            notification.ReadAt,
            known == notification.Kind ? null : notification.Kind,
            notification.DeletedAt);
    }

    public Notification ToNotification() =>
        new(Id, RecipientId, ActualKind ?? Kind, CampaignId, SessionId, ActorId, Date, CreatedAt, ReadAt, DeletedAt);

    // During a rollout the replicas of the previous version cannot read a kind they do not know
    private static NotificationKind KindForOldReplicas(NotificationKind kind) =>
        kind is NotificationKind.PollOpened or NotificationKind.DateProposed ? kind : NotificationKind.DateFixed;
}
