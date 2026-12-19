using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.EndSessionFight;

public sealed class EndSessionFightCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<EndSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(EndSessionFightCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            (session, now) => session.EndFight(command.EncounterId, now),
            cancellationToken);
}
