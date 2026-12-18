using DmTool.Domain.Characters;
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
        FighterValues values)
    {
        CombatantId = combatantId;
        CharacterId = characterId;
        Name = name;
        Side = side;
        GroupKey = groupKey;
        Quantity = quantity;
        Values = values;
    }

    public CombatantId? CombatantId { get; }

    public CharacterId? CharacterId { get; }

    public string Name { get; }

    public FighterSide Side { get; }

    public string GroupKey { get; }

    public int Quantity { get; }

    public FighterValues Values { get; }

    public static Contender Of(Combatant combatant, CharacterId? npcCharacterId, FighterValues values)
    {
        var side = combatant.Side == CombatantSide.Ally ? FighterSide.Ally : FighterSide.Enemy;

        return new Contender(
            combatant.Id,
            npcCharacterId,
            combatant.Name,
            side,
            GroupKeyOf(combatant.Source, side),
            combatant.Quantity,
            values);
    }

    public static Contender Of(Character character, FighterValues values) =>
        new(null, character.Id, character.Name ?? string.Empty, FighterSide.Party, $"character:{character.Id}", 1, values);

    private static string GroupKeyOf(CombatantSource source, FighterSide side) =>
        source switch
        {
            { EntryId: { } entryId } => $"{side}:{entryId}",
            { StatblockId: { } statblockId } => $"{side}:{statblockId}",
            _ => $"npc:{source.NpcId}",
        };
}
