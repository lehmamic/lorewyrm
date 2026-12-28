using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeEncounterCombatants;

public sealed class ChangeEncounterCombatantsCommandHandler(
    EncounterEditor editor, EncounterReferences references, ICharacterRepository characters, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeEncounterCombatantsCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(ChangeEncounterCombatantsCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Combatants,
            async (encounter, campaign, now) => encounter.ChangeCombatants(
                [
                    .. await references.ResolveAsync(campaign, encounter.Combatants, command.Combatants, cancellationToken),
                    .. await FindWaitingAsync(encounter, campaign, command.Combatants, cancellationToken),
                ],
                now),
            cancellationToken);

    // The client does not see the place of an NPC that accompanies the group, so it cannot send it back.
    private async Task<IEnumerable<Combatant>> FindWaitingAsync(
        Encounter encounter, Campaign campaign, IReadOnlyList<CombatantData> sent, CancellationToken cancellationToken)
    {
        var shown = encounter.CombatantsBeside(await characters.ListByCampaignAsync(campaign.Id, cancellationToken));

        return encounter.Combatants.Except(shown).Where(waiting => sent.All(data => data.NpcId != waiting.Source.NpcId));
    }
}
