using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Sessions.Logs;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListSessionLogs;

public sealed class ListSessionLogsQueryHandler(
    ISessionLogRepository logs, SessionLogAccess access, SessionLogResponses responses, IAuthorizationPolicy policy)
    : IQueryHandler<ListSessionLogsQuery, IReadOnlyList<SessionLogResponse>>
{
    public async ValueTask<IReadOnlyList<SessionLogResponse>> Handle(
        ListSessionLogsQuery query, CancellationToken cancellationToken)
    {
        var (session, campaign) = await access.AuthorizeViewAsync(query.SessionId, policy, cancellationToken);
        var visible = (await logs.ListBySessionAsync(session.Id, cancellationToken))
            .Where(log => access.CanView(log, session.Status, campaign, policy))
            .OrderBy(log => log.CreatedAt)
            .ThenBy(log => log.Id.Value)
            .ToList();

        return await responses.CreateAsync(visible, campaign, cancellationToken);
    }
}
