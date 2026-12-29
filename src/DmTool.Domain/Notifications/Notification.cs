using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Notifications;

public sealed class Notification : Entity<NotificationId>
{
    public Notification(
        NotificationId id,
        UserId recipientId,
        NotificationKind kind,
        CampaignId campaignId,
        SessionId? sessionId,
        UserId actorId,
        LocalDateTime? date,
        Instant createdAt,
        Instant? readAt,
        Instant? deletedAt = null,
        NotificationSecret? secret = null)
    {
        Id = id;
        RecipientId = recipientId;
        Kind = kind;
        CampaignId = campaignId;
        SessionId = sessionId;
        ActorId = actorId;
        Date = date;
        CreatedAt = createdAt;
        ReadAt = readAt;
        DeletedAt = deletedAt;
        Secret = secret;
    }

    public UserId RecipientId { get; }

    public NotificationKind Kind { get; }

    public CampaignId CampaignId { get; }

    public SessionId? SessionId { get; }

    public NotificationSecret? Secret { get; }

    public UserId ActorId { get; }

    public LocalDateTime? Date { get; }

    public Instant CreatedAt { get; }

    public Instant? ReadAt { get; }

    public Instant? DeletedAt { get; }

    public static Notification Create(
        UserId recipient, NotificationKind kind, Session session, UserId actor, LocalDateTime? date, Instant now) =>
        new(NotificationId.New(), recipient, kind, session.CampaignId, session.Id, actor, date, now, readAt: null);

    public static Notification CreateForSecret(
        UserId recipient, CampaignId campaign, NotificationSecret secret, UserId actor, Instant now) =>
        new(
            NotificationId.New(),
            recipient,
            NotificationKind.SecretReleased,
            campaign,
            sessionId: null,
            actor,
            date: null,
            now,
            readAt: null,
            secret: secret);
}
