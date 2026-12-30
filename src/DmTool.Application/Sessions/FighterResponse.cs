using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

public sealed record FighterResponse(
    Guid Id,
    Guid? CombatantId,
    Guid? CharacterId,
    string Name,
    int Number,
    FighterSide Side,
    string GroupKey,
    int? Initiative,
    int? InitiativeBonus,
    string? InitiativeDice,
    int? MaximumHitPoints,
    int Damage,
    int TemporaryHitPoints,
    IReadOnlyList<FighterConditionResponse> Conditions,
    bool IsOut,
    string? EntryId,
    Guid? StatblockId,
    Guid? NpcId,
    int? StatblockMaximumHitPoints,
    Guid? HazardId);
