using System.Text.Json;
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

    internal string MapGroupKey(EntryReferenceMap map, string path) =>
        Source?.EntryId is { } entryId ? $"{Side}:{map.Entry(path, entryId)}" : GroupKey;

    private static CombatantSource? ReadSource(string groupKey) =>
        groupKey.Split(':', 2) switch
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
        if (Conditions.Count == 0)
        {
            return this;
        }

        var levels = JsonSerializer.Serialize(Conditions.ToDictionary(
            condition => condition.EntryId.Value, condition => condition.Level, StringComparer.Ordinal));
        var mapped = map($"{path}.conditions", EntryReferenceForm.Json, levels);

        return mapped == levels
            ? this
            : this with
            {
                Conditions =
                [
                    .. JsonSerializer.Deserialize<Dictionary<string, int>>(mapped)!
                        .Select(condition => new FighterCondition(CompendiumEntryId.From(condition.Key), condition.Value)),
                ],
            };
    }

    internal Fighter With(FighterState state)
    {
        if (CharacterId is not null
            && (state.MaximumHitPoints is not null || state.Damage != 0 || state.TemporaryHitPoints is > 0 or < 0
                || state.Conditions.Count > 0))
        {
            throw new DomainException("Hit points and conditions of a character are kept on its sheet.");
        }

        if (state.Initiative is < -MaxInitiative or > MaxInitiative)
        {
            throw new DomainException($"The initiative is -{MaxInitiative} to {MaxInitiative}.");
        }

        if (state.MaximumHitPoints is < 0 or > MaxHitPoints)
        {
            throw new DomainException($"The maximum of the hit points is 0 to {MaxHitPoints}.");
        }

        if (state.Damage < 0 || state.Damage > (state.MaximumHitPoints ?? MaxHitPoints))
        {
            throw new DomainException("The damage is 0 to the maximum of the hit points.");
        }

        if (state.TemporaryHitPoints is < 0 or > MaxHitPoints)
        {
            throw new DomainException($"The temporary hit points are 0 to {MaxHitPoints}.");
        }

        if (state.Conditions.Count > MaxConditions
            || state.Conditions.DistinctBy(condition => condition.EntryId).Count() != state.Conditions.Count)
        {
            throw new DomainException($"A fighter has at most {MaxConditions} conditions, each of them once.");
        }

        if (state.Conditions.Any(condition => condition.Level is < 1 or > MaxConditionLevel))
        {
            throw new DomainException($"The level of a condition is 1 to {MaxConditionLevel}.");
        }

        return this with
        {
            Initiative = state.Initiative,
            MaximumHitPoints = state.MaximumHitPoints,
            Damage = state.Damage,
            TemporaryHitPoints = state.TemporaryHitPoints ?? TemporaryHitPoints,
            Conditions = [.. state.Conditions],
            IsOut = state.IsOut,
        };
    }
}
