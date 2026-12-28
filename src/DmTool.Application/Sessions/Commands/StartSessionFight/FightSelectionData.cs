using DmTool.Application.Encounters;

namespace DmTool.Application.Sessions.Commands.StartSessionFight;

public sealed record FightSelectionData(
    IReadOnlyList<FightCharacterChoiceData> Characters,
    IReadOnlyList<FightCombatantChoiceData> Combatants,
    IReadOnlyList<CombatantData> Added);
