using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;

namespace DmTool.Domain.Sessions;

public sealed record Contender
{
    private Contender(
        CombatantId? combatantId,
        CharacterId? characterId,
        string name,
        FighterSide side,
        string groupKey,
        int quantity,
        bool isUnique,
        FighterValues values,
        IReadOnlyList<string> formerGroupKeys)
    {
        CombatantId = combatantId;
        CharacterId = characterId;
        Name = name;
        Side = side;
        GroupKey = groupKey;
        Quantity = quantity;
        IsUnique = isUnique;
        Values = values;
        FormerGroupKeys = formerGroupKeys;
    }

    public CombatantId? CombatantId { get; }

    public CharacterId? CharacterId { get; }

    public string Name { get; }

    public FighterSide Side { get; }

    public string GroupKey { get; }

    public int Quantity { get; }

    public bool IsUnique { get; }

    public FighterValues Values { get; }

    public HazardId? HazardId { get; private init; }

    // The fixed initiative of a hazard, everybody else rolls.
    public int? Initiative { get; private init; }

    // The NPC that a character of the group was, it may stand in the fight already.
    public ArticleId? CompanionArticleId { get; private init; }

    private IReadOnlyList<string> FormerGroupKeys { get; }

    public static Contender Of(
        Combatant combatant, CharacterId? npcCharacterId, FighterValues values, EntryReplacements? replacements = null)
    {
        var side = combatant.Side == CombatantSide.Ally ? FighterSide.Ally : FighterSide.Enemy;
        var source = combatant.Source.EntryId is { } entryId && replacements is not null
            ? CombatantSource.OfEntry(replacements.Resolve(entryId))
            : combatant.Source;

        return new Contender(
            combatant.Id,
            npcCharacterId,
            combatant.Name,
            side,
            GroupKeyOf(source, side),
            combatant.Quantity,
            isUnique: source.NpcId is not null,
            values,
            source.EntryId is { } current && replacements is not null
                ? [.. replacements.ReplacedBy(current).Select(former => $"{side}:{former}")]
                : []);
    }

    public static Contender Of(EncounterHazard hazard, FighterValues values, EntryReplacements? replacements = null)
    {
        var entryId = replacements?.Resolve(hazard.EntryId) ?? hazard.EntryId;

        return new Contender(
            null,
            null,
            hazard.Name,
            // No side of its own, a server of an earlier release reads the same fights.
            FighterSide.Enemy,
            HazardGroupKey.Of(hazard.Id, entryId),
            hazard.Quantity,
            isUnique: false,
            values,
            replacements is null
                ? []
                : [.. replacements.ReplacedBy(entryId).Select(former => HazardGroupKey.Of(hazard.Id, CompendiumEntryId.From(former)))])
        {
            HazardId = hazard.Id,
            Initiative = hazard.Initiative,
        };
    }

    public static Contender Of(Character character, FighterValues values) =>
        new(
            null, character.Id, character.Name ?? string.Empty,
            character.IsCompanion ? FighterSide.Ally : FighterSide.Party, $"character:{character.Id}", 1,
            isUnique: true, values, [])
        {
            CompanionArticleId = character.CompanionArticleId,
        };

    internal string FindGroupKeyAmong(IReadOnlySet<string> groupKeys) =>
        groupKeys.Contains(GroupKey) ? GroupKey : FormerGroupKeys.FirstOrDefault(groupKeys.Contains) ?? GroupKey;

    private static string GroupKeyOf(CombatantSource source, FighterSide side) =>
        source switch
        {
            { EntryId: { } entryId } => $"{side}:{entryId}",
            { StatblockId: { } statblockId } => $"{side}:{statblockId}",
            _ => $"npc:{source.NpcId}",
        };
}
