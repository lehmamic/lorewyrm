using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.MarkSessionPlayed;

public sealed class MarkSessionPlayedCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<MarkSessionPlayedCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(MarkSessionPlayedCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Schedule,
            (session, now) => session.MarkPlayed(now),
            cancellationToken);
}
