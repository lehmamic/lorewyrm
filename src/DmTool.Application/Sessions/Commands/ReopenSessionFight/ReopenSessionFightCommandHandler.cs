using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ReopenSessionFight;

public sealed class ReopenSessionFightCommandHandler(SessionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<ReopenSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ReopenSessionFightCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            (session, now) => session.ReopenFight(command.EncounterId, now),
            cancellationToken);
}
