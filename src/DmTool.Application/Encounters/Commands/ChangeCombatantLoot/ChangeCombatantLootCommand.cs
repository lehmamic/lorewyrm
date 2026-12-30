using DmTool.Application.Articles;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeCombatantLoot;

public sealed record ChangeCombatantLootCommand(
    EncounterId EncounterId,
    CombatantId CombatantId,
    IReadOnlyList<LootItemData> Add,
    IReadOnlyList<LootItemData> Remove)
    : ICommand<EncounterResponse>;
