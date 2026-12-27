using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record SessionLogDocument(
    SessionLogId Id,
    SessionId SessionId,
    CampaignId CampaignId,
    UserId AuthorId,
    SessionLogKind Kind,
    CharacterId? CharacterId,
    string Text,
    string Secret,
    bool IsReleased,
    bool IsSecretReleased,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    long? Version = null,
    Instant? ReleasedAt = null)
{
    public const string CollectionName = "sessionLogs";

    public static SessionLogDocument From(SessionLog log) =>
        new(
            log.Id,
            log.SessionId,
            log.CampaignId,
            log.AuthorId,
            log.Kind,
            log.CharacterId,
            log.Text,
            log.Secret.Value,
            log.IsReleased,
            log.IsSecretReleased,
            log.CreatedAt,
            log.UpdatedAt,
            log.DeletedAt,
            log.Version,
            log.ReleasedAt);

    public SessionLog ToSessionLog() =>
        new(
            Id,
            SessionId,
            CampaignId,
            AuthorId,
            Kind,
            CharacterId,
            Text,
            Secret,
            IsReleased,
            IsSecretReleased,
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Version,
            ReleasedAt);
}
