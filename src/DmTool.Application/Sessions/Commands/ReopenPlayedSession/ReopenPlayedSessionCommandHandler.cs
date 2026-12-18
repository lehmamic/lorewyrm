using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ReopenPlayedSession;

public sealed class ReopenPlayedSessionCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ReopenPlayedSessionCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ReopenPlayedSessionCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) => session.ReopenPlayed(now),
            cancellationToken);
}
