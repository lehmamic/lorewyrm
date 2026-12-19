using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Sessions.Logs;

public sealed record SessionLogResponse(
    Guid Id,
    Guid SessionId,
    SessionLogAuthorResponse Author,
    SessionLogKind Kind,
    SessionReferenceResponse? Character,
    string Text,
    string? Secret,
    bool IsReleased,
    bool? IsSecretReleased,
    bool ViewerCanEdit,
    Instant CreatedAt,
    Instant? UpdatedAt);
