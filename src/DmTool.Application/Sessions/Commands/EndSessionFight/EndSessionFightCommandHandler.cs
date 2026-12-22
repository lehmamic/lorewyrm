using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.EndSessionFight;

public sealed class EndSessionFightCommandHandler(
    SessionEditor editor, PlayedEncounters playedEncounters, IAuthorizationPolicy policy)
    : ICommandHandler<EndSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(EndSessionFightCommand command, CancellationToken cancellationToken)
    {
        Instant? endedAt = null;
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            (session, now) =>
            {
                session.EndFight(command.EncounterId, now);
                endedAt = session.Run.Value.FindFight(command.EncounterId)?.EndedAt;
            },
            cancellationToken);

        if (endedAt is { } ended)
        {
            await playedEncounters.MarkAsync(command.EncounterId, ended, cancellationToken);
        }

        return response;
    }
}
