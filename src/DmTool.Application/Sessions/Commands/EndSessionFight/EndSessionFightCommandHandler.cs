using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using Mediator;

namespace DmTool.Application.Sessions.Commands.EndSessionFight;

public sealed class EndSessionFightCommandHandler(
    SessionEditor editor, PlayedEncounters playedEncounters, IAuthorizationPolicy policy)
    : ICommandHandler<EndSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(EndSessionFightCommand command, CancellationToken cancellationToken)
    {
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            (session, now) => session.EndFight(command.EncounterId, now),
            cancellationToken);

        await playedEncounters.MarkAsync(command.EncounterId, command.SessionId, cancellationToken);

        return response;
    }
}
