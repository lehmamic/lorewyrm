using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.StartSessionFight;

public sealed class StartSessionFightCommandHandler(SessionEditor editor, IEncounterRepository encounters, ContenderLoader contenderLoader, IAuthorizationPolicy policy)
    : ICommandHandler<StartSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(StartSessionFightCommand command, CancellationToken cancellationToken)
    {
        IReadOnlyList<Contender> contenders = [];

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            async (campaign, token) =>
            {
                var encounter = await encounters.LoadLiveAsync(command.EncounterId, token);
                contenders = encounter.CampaignId == campaign.Id
                    ? await contenderLoader.LoadAsync(campaign, encounter, command.Locale, token)
                    : throw new ReferenceNotFoundException("The encounter is not available in this campaign.");
            },
            (session, now) => session.StartFight(command.EncounterId, contenders, now),
            cancellationToken);
    }
}
