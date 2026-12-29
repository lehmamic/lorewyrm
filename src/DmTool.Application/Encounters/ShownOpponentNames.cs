using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Encounters;

internal sealed class ShownOpponentNames(
    IReadOnlyDictionary<CompendiumEntryId, RenamedEntry> renamed,
    IReadOnlyDictionary<CampaignId, SourceAccess> accesses,
    IReadOnlyDictionary<ArticleId, Article> npcs,
    ContentLanguage reader)
{
    public string Of(CampaignId campaignId, CompendiumEntryId? entryId, ArticleId? npcId, string stored) =>
        npcId is { } npc && npcs.TryGetValue(npc, out var article) && article.IsNpcOf(campaignId)
            ? article.ShownName(stored, reader)
            : entryId is { } id && renamed.TryGetValue(id, out var entry) ? entry.NameFor(stored, accesses[campaignId]) : stored;
}
