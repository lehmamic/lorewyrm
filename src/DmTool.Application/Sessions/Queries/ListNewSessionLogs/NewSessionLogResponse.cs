using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Sessions.Queries.ListNewSessionLogs;

public sealed record NewSessionLogResponse(
    Guid Id,
    SessionLogKind Kind,
    SessionLogAuthorResponse Author,
    SessionReferenceResponse? Character,
    string Text,
    Instant SharedSince,
    SessionReferenceResponse Session,
    SessionReferenceResponse Campaign);
