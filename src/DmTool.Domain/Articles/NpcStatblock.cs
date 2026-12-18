using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Domain.Articles;

public sealed record NpcStatblock
{
    private NpcStatblock(CompendiumEntryId? entryId, StatblockId? statblockId, CharacterId? characterId)
    {
        EntryId = entryId;
        StatblockId = statblockId;
        CharacterId = characterId;
    }

    public CompendiumEntryId? EntryId { get; }

    public StatblockId? StatblockId { get; }

    public CharacterId? CharacterId { get; }

    public static NpcStatblock OfEntry(CompendiumEntryId id) => new(id, null, null);

    public static NpcStatblock OfStatblock(StatblockId id) => new(null, id, null);

    public static NpcStatblock OfCharacter(CharacterId id) => new(null, null, id);
}
