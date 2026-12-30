using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;

namespace DmTool.Domain.Sessions;

public sealed record Fighter(
    FighterId Id,
    CombatantId? CombatantId,
    CharacterId? CharacterId,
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
    IReadOnlyList<FighterCondition> Conditions,
    bool IsOut)
{
    public const int MaxInitiative = 1_000;
    public const int MaxHitPoints = 100_000;
    public const int MaxConditions = 50;
    public const int MaxConditionLevel = 20;

    public CombatantSource? Source => ReadSource(GroupKey);

    public HazardId? HazardId => HazardGroupKey.Read(GroupKey)?.HazardId;

    // A hazard without an initiative stands in the fight, but not in the turn order.
    public bool IsWaiting => HazardId is not null && Initiative is null;

    public bool TakesTurns => !IsOut && !IsWaiting;

    public bool IsDown => CharacterId is null && ShownMaximumHitPoints is { } maximum && Damage >= maximum;

    // An NPC without a character sheet keeps hit points and conditions on its article.
    public ArticleId? LiveNpcId => CharacterId is null ? Source?.NpcId : null;

    // What the game master set for the NPC, null while the stat block says it.
    public int? OverriddenMaximumHitPoints { get; init; }

    public int? ShownMaximumHitPoints => OverriddenMaximumHitPoints ?? MaximumHitPoints;

    public int? StatblockMaximumHitPoints => LiveNpcId is null ? null : MaximumHitPoints;

    internal static Fighter Of(Contender contender, string groupKey, int number, int? initiative) =>
        new(
            FighterId.New(),
            contender.CombatantId,
            contender.CharacterId,
            contender.Name,
            number,
            contender.Side,
            groupKey,
            initiative,
            contender.Values.InitiativeBonus,
            contender.CharacterId is null ? null : contender.Values.InitiativeDice,
            contender.CharacterId is null ? contender.Values.MaximumHitPoints : null,
            Damage: 0,
            TemporaryHitPoints: 0,
            Conditions: [],
            IsOut: false);

    // An NPC that stands here without its character gets it, and with it the hit points of the sheet.
    internal Fighter As(Contender contender) =>
        contender.CharacterId is null || CharacterId is not null
            ? this with { Side = contender.Side }
            : Of(contender, GroupKey, Number, Initiative) with { Id = Id, CombatantId = CombatantId, IsOut = IsOut };

    internal string MapGroupKey(EntryReferenceMap map, string path) =>
        HazardGroupKey.Read(GroupKey) is { } hazard ? HazardGroupKey.Of(hazard.HazardId, map.Entry(path, hazard.EntryId))
        : Source?.EntryId is { } entryId ? $"{Side}:{map.Entry(path, entryId)}"
        : GroupKey;

    private static CombatantSource? ReadSource(string groupKey) =>
        HazardGroupKey.Read(groupKey) is { } hazard ? CombatantSource.OfEntry(hazard.EntryId) : groupKey.Split(':', 2) switch
        {
            ["npc", var id] when Guid.TryParse(id, out var npcId) => CombatantSource.OfNpc(ArticleId.From(npcId)),
            [var side, var id] when Enum.TryParse<FighterSide>(side, out _) =>
                CompendiumEntryId.TryFrom(id, out var entryId) ? CombatantSource.OfEntry(entryId)
                : Guid.TryParse(id, out var statblockId) ? CombatantSource.OfStatblock(StatblockId.From(statblockId))
                : null,
            _ => null,
        };

    internal Fighter WithEntryReferences(EntryReferenceMap map, string path)
    {
        var conditions = VitalsRules.Map(Conditions, map, $"{path}.conditions");

        return ReferenceEquals(conditions, Conditions) ? this : this with { Conditions = conditions };
    }

    public Fighter Showing(NpcVitals vitals)
    {
        var shown = this with { OverriddenMaximumHitPoints = vitals.MaximumHitPoints };

        return shown with
        {
            Damage = Math.Min(vitals.Damage, shown.ShownMaximumHitPoints ?? MaxHitPoints),
            TemporaryHitPoints = vitals.TemporaryHitPoints,
            Conditions = vitals.Conditions,
        };
    }

    // What the fight itself holds of an NPC, null while nothing has happened to it.
    public NpcVitals? ToVitals() =>
        Damage > 0 || TemporaryHitPoints > 0 || Conditions.Count > 0
            ? new NpcVitals(ShownMaximumHitPoints, Damage, TemporaryHitPoints, Conditions)
            : null;

    internal Fighter WithStatblockMaximum(int? maximum)
    {
        var changed = this with { MaximumHitPoints = maximum };

        return changed with { Damage = Math.Min(Damage, changed.ShownMaximumHitPoints ?? MaxHitPoints) };
    }

    internal Fighter With(FighterState state)
    {
        if (CharacterId is not null
            && (state.MaximumHitPoints is not null || state.Damage is > 0 or < 0 || state.TemporaryHitPoints is > 0 or < 0
                || state.Conditions is { Count: > 0 }))
        {
            throw new DomainException("Hit points and conditions of a character are kept on its sheet.");
        }

        if (state.Initiative is < -MaxInitiative or > MaxInitiative)
        {
            throw new DomainException($"The initiative is -{MaxInitiative} to {MaxInitiative}.");
        }

        if (state.Damage is not { } damage)
        {
            return this with { Initiative = state.Initiative, IsOut = state.IsOut };
        }

        var conditions = state.Conditions ?? Conditions;
        VitalsRules.Ensure(state.MaximumHitPoints, damage, state.TemporaryHitPoints, conditions);

        return this with
        {
            Initiative = state.Initiative,
            MaximumHitPoints = LiveNpcId is null ? state.MaximumHitPoints : MaximumHitPoints,
            OverriddenMaximumHitPoints =
                LiveNpcId is null || state.MaximumHitPoints == MaximumHitPoints ? null : state.MaximumHitPoints,
            Damage = damage,
            TemporaryHitPoints = state.TemporaryHitPoints ?? TemporaryHitPoints,
            Conditions = [.. conditions],
            IsOut = state.IsOut,
        };
    }
}
