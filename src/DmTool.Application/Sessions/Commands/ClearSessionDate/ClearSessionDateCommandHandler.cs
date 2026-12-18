using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ClearSessionDate;

public sealed class ClearSessionDateCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ClearSessionDateCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ClearSessionDateCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) => session.ClearDate(now),
            cancellationToken);
}
