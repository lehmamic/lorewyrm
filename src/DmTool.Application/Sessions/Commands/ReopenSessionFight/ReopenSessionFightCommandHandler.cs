using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.ReopenSessionFight;

public sealed class ReopenSessionFightCommandHandler(
    SessionEditor editor, NpcFightVitals npcVitals, PlayedEncounters playedEncounters, IAuthorizationPolicy policy)
    : ICommandHandler<ReopenSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ReopenSessionFightCommand command, CancellationToken cancellationToken)
    {
        Instant? endedAt = null;
        SessionFight? reopened = null;
        CampaignId? campaignId = null;
        var response = await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            (_, campaign, _) =>
            {
                campaignId = campaign.Id;
                return Task.CompletedTask;
            },
            (session, now) =>
            {
                endedAt = session.Run.Value.FindFight(command.EncounterId)?.EndedAt;
                session.ReopenFight(command.EncounterId, now);
                reopened = session.Run.Value.FindFight(command.EncounterId);
            },
            token => npcVitals.TakeOverAsync(campaignId!.Value, reopened!, token),
            cancellationToken);

        if (endedAt is { } ended)
        {
            await playedEncounters.TakeBackAsync(command.EncounterId, ended, cancellationToken);
        }

        return response;
    }
}
