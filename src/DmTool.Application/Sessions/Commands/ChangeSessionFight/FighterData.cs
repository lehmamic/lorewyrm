using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions.Commands.ChangeSessionFight;

public sealed record FighterData(
    FighterId FighterId,
    int? Initiative,
    int? MaximumHitPoints,
    int? Damage,
    IReadOnlyList<FighterConditionData>? Conditions,
    bool IsOut,
    int? TemporaryHitPoints = null);
