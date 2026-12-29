using DmTool.Application.Sessions;
using DmTool.Domain.Notifications;
using NodaTime;

namespace DmTool.Application.Notifications;

public sealed record NotificationResponse(
    Guid Id,
    NotificationKind Kind,
    SessionReferenceResponse Campaign,
    NotificationSessionResponse Session,
    string? ActorName,
    LocalDateTime? Date,
    Instant CreatedAt,
    Instant? ReadAt);
