using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record PlayedSession(SessionId Id, string Title, LocalDateTime? Date, Instant CreatedAt);
