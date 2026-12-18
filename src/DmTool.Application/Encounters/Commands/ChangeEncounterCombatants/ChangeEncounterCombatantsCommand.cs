using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeEncounterCombatants;

public sealed record ChangeEncounterCombatantsCommand(EncounterId EncounterId, IReadOnlyList<CombatantData> Combatants) : ICommand<EncounterResponse>;
