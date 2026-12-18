using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Queries.GetSession;

public sealed class GetSessionQueryHandler(
    ISessionRepository sessions, SessionAccess access, SessionResponses responses, IAuthorizationPolicy policy)
    : IQueryHandler<GetSessionQuery, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(
        GetSessionQuery query, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadLiveAsync(query.SessionId, cancellationToken);
        var campaign = await access.AuthorizeViewAsync(session, policy, cancellationToken);

        return await responses.CreateAsync(session, campaign, cancellationToken);
    }
}
