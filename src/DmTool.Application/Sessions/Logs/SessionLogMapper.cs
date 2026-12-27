using DmTool.Domain.Sessions;
using NodaTime;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Sessions.Logs;

[Mapper]
internal static partial class SessionLogMapper
{
    [MapperIgnoreSource(nameof(SessionLog.CampaignId))]
    [MapperIgnoreSource(nameof(SessionLog.AuthorId))]
    [MapperIgnoreSource(nameof(SessionLog.CharacterId))]
    [MapperIgnoreSource(nameof(SessionLog.Secret))]
    [MapperIgnoreSource(nameof(SessionLog.ReleasedSecret))]
    [MapperIgnoreSource(nameof(SessionLog.IsSecretReleased))]
    [MapperIgnoreSource(nameof(SessionLog.IsByGameMaster))]
    [MapperIgnoreSource(nameof(SessionLog.IsDeleted))]
    [MapperIgnoreSource(nameof(SessionLog.DeletedAt))]
    [MapperIgnoreSource(nameof(SessionLog.UpdatedAt))]
    [MapperIgnoreSource(nameof(SessionLog.Version))]
    [MapperIgnoreSource(nameof(SessionLog.ReleasedAt))]
    public static partial SessionLogResponse ToResponse(
        this SessionLog log,
        SessionLogAuthorResponse author,
        SessionReferenceResponse? character,
        string? secret,
        bool? isSecretReleased,
        bool viewerCanEdit,
        Instant? updatedAt);

    private static Guid MapId(SessionLogId id) => id.Value;

    private static Guid MapSessionId(SessionId id) => id.Value;
}
