using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.RestoreSession;

public sealed class RestoreSessionCommandHandler(
    ISessionRepository sessions,
    SessionAccess access,
    SessionResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreSessionCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(RestoreSessionCommand command, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadAsync(command.SessionId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(session, policy, cancellationToken);

        session.Restore(clock.GetCurrentInstant());
        await sessions.UpdateAsync(session, cancellationToken);

        return await responses.CreateAsync(session, campaign, cancellationToken);
    }
}
