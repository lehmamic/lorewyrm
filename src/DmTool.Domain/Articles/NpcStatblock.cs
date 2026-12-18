using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Domain.Articles;

public sealed record NpcStatblock
{
    private NpcStatblock(CompendiumEntryId? entryId, StatblockId? statblockId)
    {
        EntryId = entryId;
        StatblockId = statblockId;
    }

    public CompendiumEntryId? EntryId { get; }

    public StatblockId? StatblockId { get; }

    public static NpcStatblock OfEntry(CompendiumEntryId id) => new(id, null);

    public static NpcStatblock OfStatblock(StatblockId id) => new(null, id);
}
