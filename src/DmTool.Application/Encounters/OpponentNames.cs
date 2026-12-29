using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Compendium;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Encounters;

public sealed class OpponentNames(
    CompendiumEntryLookup lookup,
    ICompendiumSourceAccess sourceAccess,
    IArticleRepository articles,
    ReaderLanguage readers)
{
    internal async Task<ShownOpponentNames> LoadAsync(
        IEnumerable<StoredOpponent> opponents, CancellationToken cancellationToken)
    {
        StoredOpponent[] all = [.. opponents];
        StoredOpponent[] wanted = [.. all.Where(opponent => opponent.EntryId is not null)];
        ArticleId[] npcIds = [.. all.Select(opponent => opponent.NpcId).OfType<ArticleId>().Distinct()];
        var npcs = npcIds.Length == 0
            ? []
            : (await articles.ListByIdsAsync(npcIds, cancellationToken)).ToDictionary(npc => npc.Id);
        var renamed = await lookup.FindRenamedAsync(
            [.. wanted.Select(opponent => opponent.EntryId!.Value).Distinct()], cancellationToken);
        var accesses = new Dictionary<CampaignId, SourceAccess>();

        foreach (var campaign in wanted
                     .Where(opponent => renamed.ContainsKey(opponent.EntryId!.Value))
                     .Select(opponent => opponent.Campaign)
                     .DistinctBy(campaign => campaign.Id))
        {
            accesses[campaign.Id] = await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken);
        }

        return new ShownOpponentNames(renamed, accesses, npcs, await readers.GetAsync(cancellationToken));
    }
}
