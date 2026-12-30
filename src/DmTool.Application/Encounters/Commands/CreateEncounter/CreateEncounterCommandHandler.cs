using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Encounters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Encounters.Commands.CreateEncounter;

public sealed class CreateEncounterCommandHandler(
    IEncounterRepository encounters,
    EncounterAccess access,
    EncounterReferences references,
    EncounterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CreateEncounterCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(CreateEncounterCommand command, CancellationToken cancellationToken)
    {
        var campaign = await access.AuthorizeAsync(
            command.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
        var sceneIds = command.SceneIds ?? [];
        await references.EnsureScenesAsync(campaign, sceneIds, cancellationToken);
        await references.EnsureSessionAsync(campaign, command.SessionId, cancellationToken);

        var now = clock.GetCurrentInstant();
        var encounter = Encounter.Create(campaign.Id, command.Title, sceneIds, command.SessionId, now);

        if (command.Combatants is { } combatants)
        {
            encounter.ChangeCombatants(await references.ResolveNewAsync(campaign, combatants, cancellationToken), now);
        }

        if (command.Hazards is { } hazards)
        {
            encounter.ChangeHazards(await references.ResolveHazardsAsync(campaign, [], hazards, cancellationToken), now);
        }

        if (command.ParticipantIds is { } participantIds)
        {
            await references.EnsureParticipantsAsync(encounter, campaign, participantIds, cancellationToken);
            encounter.ChangeParticipants(participantIds, now);
        }

        await encounters.AddAsync(encounter, cancellationToken);

        return await responses.CreateAsync(encounter, campaign, cancellationToken);
    }
}
