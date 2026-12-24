using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Encounters;

internal sealed class ShownOpponentNames(
    IReadOnlyDictionary<CompendiumEntryId, RenamedEntry> renamed, IReadOnlyDictionary<CampaignId, SourceAccess> accesses)
{
    public string Of(CampaignId campaignId, CompendiumEntryId? entryId, string stored) =>
        entryId is { } id && renamed.TryGetValue(id, out var entry) ? entry.NameFor(stored, accesses[campaignId]) : stored;
}
