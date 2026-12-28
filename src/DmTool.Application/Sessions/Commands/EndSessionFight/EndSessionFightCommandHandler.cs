using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Sessions.Commands.EndSessionFight;

public sealed class EndSessionFightCommandHandler(
    SessionEditor editor, NpcFightVitals npcVitals, PlayedEncounters playedEncounters, IAuthorizationPolicy policy)
    : ICommandHandler<EndSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(EndSessionFightCommand command, CancellationToken cancellationToken)
    {
        IReadOnlyDictionary<ArticleId, NpcVitals>? vitals = null;
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            async (session, campaign, token) =>
                vitals = await npcVitals.LoadAsync(campaign.Id, session.Run.Value.FindFight(command.EncounterId), token),
            (session, now) => session.EndFight(command.EncounterId, now, vitals),
            _ => Task.CompletedTask,
            cancellationToken);

        await playedEncounters.MarkAsync(command.EncounterId, command.SessionId, cancellationToken);

        return response;
    }
}
