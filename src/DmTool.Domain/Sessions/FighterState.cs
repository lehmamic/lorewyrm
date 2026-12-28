namespace DmTool.Domain.Sessions;

public sealed record FighterState(
    FighterId FighterId,
    int? Initiative,
    int? MaximumHitPoints,
    int? Damage,
    IReadOnlyList<FighterCondition>? Conditions,
    bool IsOut,
    int? TemporaryHitPoints = null);
