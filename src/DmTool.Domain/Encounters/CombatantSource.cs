using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Domain.Encounters;

public sealed record CombatantSource
{
    private CombatantSource(CompendiumEntryId? entryId, StatblockId? statblockId, ArticleId? npcId)
    {
        EntryId = entryId;
        StatblockId = statblockId;
        NpcId = npcId;
    }

    public CompendiumEntryId? EntryId { get; }

    public StatblockId? StatblockId { get; }

    public ArticleId? NpcId { get; }

    public static CombatantSource OfEntry(CompendiumEntryId id) => new(id, null, null);

    public static CombatantSource OfStatblock(StatblockId id) => new(null, id, null);

    public static CombatantSource OfNpc(ArticleId id) => new(null, null, id);
}
