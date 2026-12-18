using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeEncounterCombatants;

public sealed class ChangeEncounterCombatantsCommandHandler(EncounterEditor editor, EncounterReferences references, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeEncounterCombatantsCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(ChangeEncounterCombatantsCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Combatants,
            async (encounter, campaign, now) => encounter.ChangeCombatants(
                await references.ResolveAsync(campaign, encounter.Combatants, command.Combatants, cancellationToken), now),
            cancellationToken);
}
