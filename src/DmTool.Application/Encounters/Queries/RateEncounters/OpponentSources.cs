using System.Text.Json.Nodes;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Encounters.Queries.RateEncounters;

internal sealed record OpponentSources(
    IReadOnlyDictionary<ArticleId, NpcStatblock?> Npcs,
    IReadOnlyDictionary<CompendiumEntryId, CompendiumEntry> Entries,
    IReadOnlyDictionary<StatblockId, string> Statblocks)
{
    public bool IsNpcWithoutStatblock(Combatant combatant) =>
        combatant.Source.NpcId is { } npcId && Npcs.TryGetValue(npcId, out var statblock) && statblock is null;

    public JsonObject? Find(Combatant combatant)
    {
        var npc = combatant.Source.NpcId is { } npcId ? Npcs.GetValueOrDefault(npcId) : null;

        if ((combatant.Source.EntryId ?? npc?.EntryId) is { } entryId)
        {
            return Entries.GetValueOrDefault(entryId)?.ToOpponent(combatant.Quantity);
        }

        return (combatant.Source.StatblockId ?? npc?.StatblockId) is { } statblockId
               && Statblocks.TryGetValue(statblockId, out var data)
            ? EncounterDifficultyCalculation.ToOpponent(data, combatant.Quantity)
            : null;
    }
}
