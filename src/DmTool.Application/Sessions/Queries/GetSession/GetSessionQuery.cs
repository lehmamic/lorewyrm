using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Queries.GetSession;

public sealed record GetSessionQuery(SessionId SessionId) : IQuery<SessionResponse>;
