using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeCombatantLoot;

public sealed class ChangeCombatantLootCommandHandler(EncounterEditor editor, LootReferences loot, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeCombatantLootCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(ChangeCombatantLootCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.None,
            async (encounter, campaign, now) =>
            {
                var combatant = encounter.Combatants.FirstOrDefault(candidate => candidate.Id == command.CombatantId)
                    ?? throw new ReferenceNotFoundException("The combatant is not part of this encounter.");
                var change = await loot.ResolveChangeAsync(
                    campaign, command.Add, command.Remove, (Combatant.MaxLoot, "A combatant"), cancellationToken);
                var changed = combatant.WithChangedLoot(
                    [.. change.Removed.Zip(command.Remove, (item, sent) => new CombatantLoot(item, Carriers(sent)))],
                    [.. change.Added.Zip(command.Add, (item, sent) => new CombatantLoot(item, Carriers(sent)))],
                    change.CurrentId);
                encounter.ChangeCombatants(
                    [.. encounter.Combatants.Select(other => other.Id == changed.Id ? changed : other)], now);
            },
            cancellationToken);

    // Zero and nothing both mean each of the row.
    private static int? Carriers(LootItemData sent) => sent.Carriers is 0 ? null : sent.Carriers;
}
