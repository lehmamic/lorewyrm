using Mediator;

namespace DmTool.Application.Sessions.Queries.ListNewSessionLogs;

public sealed record ListNewSessionLogsQuery(int Limit = ListNewSessionLogsQuery.DefaultLimit)
    : IQuery<IReadOnlyList<NewSessionLogResponse>>
{
    public const int DefaultLimit = 5;
    public const int MaxLimit = 50;
}
