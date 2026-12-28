using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record FighterDocument(
    FighterId Id,
    CombatantId? CombatantId,
    CharacterId? CharacterId,
    string Name,
    int Number,
    FighterSide Side,
    string GroupKey,
    int? Initiative,
    int? InitiativeBonus,
    int? MaximumHitPoints,
    int Damage,
    IReadOnlyList<FighterConditionDocument> Conditions,
    bool IsOut,
    string? InitiativeDice = null,
    int TemporaryHitPoints = 0,
    int? OverriddenMaximumHitPoints = null)
{
    public static FighterDocument From(Fighter fighter) =>
        new(
            fighter.Id,
            fighter.CombatantId,
            fighter.CharacterId,
            fighter.Name,
            fighter.Number,
            fighter.Side,
            fighter.GroupKey,
            fighter.Initiative,
            fighter.InitiativeBonus,
            fighter.MaximumHitPoints,
            fighter.Damage,
            [.. fighter.Conditions.Select(FighterConditionDocument.From)],
            fighter.IsOut,
            fighter.InitiativeDice,
            fighter.TemporaryHitPoints,
            fighter.OverriddenMaximumHitPoints);

    public Fighter ToFighter() =>
        new(
            Id,
            CombatantId,
            CharacterId,
            Name,
            Number,
            Side,
            GroupKey,
            Initiative,
            InitiativeBonus,
            InitiativeDice,
            MaximumHitPoints,
            Damage,
            TemporaryHitPoints,
            [.. Conditions.Select(condition => condition.ToCondition())],
            IsOut)
        {
            OverriddenMaximumHitPoints = OverriddenMaximumHitPoints,
        };
}
