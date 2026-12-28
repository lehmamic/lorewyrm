using DmTool.Domain.Encounters;

namespace DmTool.Application.Sessions.Commands.StartSessionFight;

public sealed record FightCombatantChoiceData(CombatantId CombatantId, int Quantity);
