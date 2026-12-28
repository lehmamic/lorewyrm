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
                await WithWaitingAsync(
                    encounter,
                    campaign,
                    await references.ResolveAsync(campaign, encounter.Combatants, command.Combatants, cancellationToken),
                    cancellationToken),
                now),
            cancellationToken);

    // The client does not see the place of an NPC that accompanies the group, so it cannot send it back.
    private async Task<IReadOnlyList<Combatant>> WithWaitingAsync(
        Encounter encounter, Campaign campaign, IReadOnlyList<Combatant> sent, CancellationToken cancellationToken)
    {
        var shown = encounter.CombatantsBeside(await characters.ListByCampaignAsync(campaign.Id, cancellationToken));
        List<Combatant> combatants = [.. sent];
        foreach (var (index, waiting) in encounter.Combatants.Index().Where(place => !shown.Contains(place.Item)))
        {
            if (sent.All(combatant => combatant.Source.NpcId != waiting.Source.NpcId))
            {
                var before = encounter.Combatants.Take(index).Select(combatant => combatant.Id).ToHashSet();
                combatants.Insert(combatants.FindLastIndex(combatant => before.Contains(combatant.Id)) + 1, waiting);
            }
        }

        return combatants;
    }
}
