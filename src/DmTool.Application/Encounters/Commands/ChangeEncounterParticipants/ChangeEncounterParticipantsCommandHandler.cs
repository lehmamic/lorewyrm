using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeEncounterParticipants;

public sealed class ChangeEncounterParticipantsCommandHandler(EncounterEditor editor, EncounterReferences references, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeEncounterParticipantsCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(ChangeEncounterParticipantsCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Participants,
            async (encounter, campaign, now) =>
            {
                await references.EnsureParticipantsAsync(encounter, campaign, command.ParticipantIds ?? [], cancellationToken);
                encounter.ChangeParticipants(command.ParticipantIds, now);
            },
            cancellationToken);
}
