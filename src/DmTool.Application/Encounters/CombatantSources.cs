using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Encounters;

internal sealed record CombatantSources(
    IReadOnlyDictionary<ArticleId, NpcStatblock?> Npcs,
    IReadOnlyDictionary<CompendiumEntryId, EntryReading> Entries,
    IReadOnlyDictionary<StatblockId, string> Statblocks)
{
    public bool IsNpcWithoutStatblock(Combatant combatant) =>
        combatant.Source.NpcId is { } npcId && Npcs.TryGetValue(npcId, out var statblock) && statblock is null;

    public CharacterId? FindCharacterId(Combatant combatant) => FindNpc(combatant)?.CharacterId;

    public IReadOnlyList<NpcStatblockPick> FindChoices(Combatant combatant) => FindNpc(combatant)?.Choices ?? [];

    public (EntryReading? Entry, string? Statblock) Find(Combatant combatant)
    {
        var npc = FindNpc(combatant);

        if ((combatant.Source.EntryId ?? npc?.EntryId) is { } entryId)
        {
            return (Entries.GetValueOrDefault(entryId), null);
        }

        return (combatant.Source.StatblockId ?? npc?.StatblockId) is { } statblockId
            ? (null, Statblocks.GetValueOrDefault(statblockId))
            : (null, null);
    }

    private NpcStatblock? FindNpc(Combatant combatant) =>
        combatant.Source.NpcId is { } npcId ? Npcs.GetValueOrDefault(npcId) : null;
}
