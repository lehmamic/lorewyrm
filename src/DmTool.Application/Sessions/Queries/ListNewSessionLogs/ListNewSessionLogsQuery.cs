using Mediator;

namespace DmTool.Application.Sessions.Queries.ListNewSessionLogs;

public sealed record ListNewSessionLogsQuery : IQuery<IReadOnlyList<NewSessionLogResponse>>;
