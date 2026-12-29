using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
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
    Instant? DeletedAt,
    CharacterId? CharacterId = null,
    CharacterSecretId? SecretId = null)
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
            notification.SessionId ?? SessionForOldReplicas(notification),
            notification.ActorId,
            notification.Date,
            notification.CreatedAt,
            notification.ReadAt,
            known == notification.Kind || notification.Secret is not null ? null : notification.Kind,
            notification.DeletedAt,
            notification.Secret?.CharacterId,
            notification.Secret?.CharacterSecretId);
    }

    public Notification ToNotification()
    {
        var secret = CharacterId is { } character && SecretId is { } id ? new NotificationSecret(character, id) : null;

        return new Notification(
            Id,
            RecipientId,
            secret is null ? ActualKind ?? Kind : NotificationKind.SecretReleased,
            CampaignId,
            secret is null ? SessionId : null,
            ActorId,
            Date,
            CreatedAt,
            ReadAt,
            DeletedAt,
            secret);
    }

    // During a rollout the replicas of the previous version cannot read a kind they do not know
    private static NotificationKind KindForOldReplicas(NotificationKind kind) =>
        kind is NotificationKind.PollOpened or NotificationKind.DateProposed ? kind : NotificationKind.DateFixed;

    // They need a session and leave out a notification whose session they do not find
    private static SessionId SessionForOldReplicas(Notification notification) =>
        SessionId.From(notification.Secret!.CharacterId.Value);
}
