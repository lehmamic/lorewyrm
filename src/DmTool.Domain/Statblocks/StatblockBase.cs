using DmTool.Domain.Compendium;

namespace DmTool.Domain.Statblocks;

public sealed record StatblockBase
{
    private StatblockBase(CompendiumEntryId? entryId, StatblockId? statblockId)
    {
        EntryId = entryId;
        StatblockId = statblockId;
    }

    public CompendiumEntryId? EntryId { get; }

    public StatblockId? StatblockId { get; }

    public static StatblockBase OfEntry(CompendiumEntryId id) => new(id, null);

    public static StatblockBase OfStatblock(StatblockId id) => new(null, id);
}
