using Mediator;

namespace DmTool.Application.Sessions.Queries.ListMySessions;

public sealed record ListMySessionsQuery : IQuery<IReadOnlyList<SessionResponse>>;
