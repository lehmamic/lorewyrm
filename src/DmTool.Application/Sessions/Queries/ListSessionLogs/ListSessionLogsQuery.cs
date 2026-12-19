using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListSessionLogs;

public sealed record ListSessionLogsQuery(SessionId SessionId) : IQuery<IReadOnlyList<SessionLogResponse>>;
