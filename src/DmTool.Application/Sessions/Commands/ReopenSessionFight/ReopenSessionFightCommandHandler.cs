using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.ReopenSessionFight;

public sealed class ReopenSessionFightCommandHandler(
    SessionEditor editor, PlayedEncounters playedEncounters, IAuthorizationPolicy policy)
    : ICommandHandler<ReopenSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ReopenSessionFightCommand command, CancellationToken cancellationToken)
    {
        Instant? endedAt = null;
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            (session, now) =>
            {
                endedAt = session.Run.Value.FindFight(command.EncounterId)?.EndedAt;
                session.ReopenFight(command.EncounterId, now);
            },
            cancellationToken);

        if (endedAt is { } ended)
        {
            await playedEncounters.TakeBackAsync(command.EncounterId, ended, cancellationToken);
        }

        return response;
    }
}
