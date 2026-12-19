using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Encounters;

public sealed class CombatantSourceLoader(IArticleRepository articles, OpponentLoader opponentLoader)
{
    internal async Task<CombatantSources> LoadAsync(
        Campaign campaign, IEnumerable<Combatant> combatants, string locale, CancellationToken cancellationToken)
    {
        Combatant[] wanted = [.. combatants];
        var sources = await LoadWithoutStatblocksAsync(campaign, wanted, cancellationToken);
        StatblockId[] statblockIds =
        [
            .. wanted.Select(combatant => combatant.Source.StatblockId)
                .Concat(sources.Npcs.Values.Select(statblock => statblock?.StatblockId))
                .OfType<StatblockId>()
                .Distinct(),
        ];

        return sources with
        {
            Statblocks = (await opponentLoader.LoadStatblocksAsync(campaign, statblockIds, locale, cancellationToken)).Data,
        };
    }

    internal async Task<CombatantSources> LoadWithoutStatblocksAsync(
        Campaign campaign, IEnumerable<Combatant> combatants, CancellationToken cancellationToken)
    {
        CombatantSource[] sources = [.. combatants.Select(combatant => combatant.Source).Distinct()];
        ArticleId[] npcIds = [.. sources.Select(source => source.NpcId).OfType<ArticleId>()];
        var npcs = npcIds.Length == 0
            ? []
            : (await articles.ListByIdsAsync(npcIds, cancellationToken))
                .Where(article => article.IsNpcOf(campaign.Id))
                .ToDictionary(article => article.Id, article => article.Npc?.Statblock?.Value);

        CompendiumEntryId[] entryIds =
        [
            .. sources.Select(source => source.EntryId)
                .Concat(npcs.Values.Select(statblock => statblock?.EntryId))
                .OfType<CompendiumEntryId>()
                .Distinct(),
        ];

        return new CombatantSources(
            npcs,
            (await opponentLoader.LoadEntriesAsync(campaign, entryIds, cancellationToken)).Usable,
            new Dictionary<StatblockId, string>());
    }
}
