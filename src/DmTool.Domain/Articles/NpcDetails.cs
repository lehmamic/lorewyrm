using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;

namespace DmTool.Domain.Articles;

public sealed record NpcDetails
{
    public const int LootMaxCount = 100;

    public NpcDetails(NpcStatblock? statblock, IReadOnlyList<LootItem> loot)
    {
        if (loot.Count > LootMaxCount)
        {
            throw new DomainException($"An NPC must not have more than {LootMaxCount} loot items.");
        }

        Statblock = statblock is null ? null : new GameMasterSecret<NpcStatblock>(statblock);
        Loot = new GameMasterSecret<IReadOnlyList<LootItem>>(loot);
    }

    public static NpcDetails Empty { get; } = new(null, []);

    public NpcDetails WithStatblock(NpcStatblock? statblock) => new(statblock, Loot.Value);

    public NpcDetails WithChangedLoot(
        IReadOnlyList<LootItem> remove, IReadOnlyList<LootItem> add, Func<CompendiumEntryId, CompendiumEntryId> currentId) =>
        new(Statblock?.Value, LootChange.Apply(Loot.Value, remove, item => item.Renamed(currentId), add));

    internal NpcDetails WithEntryReferences(EntryReferenceMap map)
    {
        var statblock = Statblock?.Value is { EntryId: { } entryId } kept
            ? map.Entry("npc.statblock", entryId) is var mapped && mapped != entryId ? NpcStatblock.OfEntry(mapped, kept.Choices) : kept
            : Statblock?.Value;
        var loot = map.Loot("npc.loot", Loot.Value);

        return (statblock, loot) == (Statblock?.Value, Loot.Value) ? this : new NpcDetails(statblock, loot);
    }

    public GameMasterSecret<NpcStatblock>? Statblock { get; }

    public GameMasterSecret<IReadOnlyList<LootItem>> Loot { get; }
}
