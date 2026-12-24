using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Compendium;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Encounters;

public sealed class OpponentNames(CompendiumEntryLookup lookup, ICompendiumSourceAccess sourceAccess)
{
    internal async Task<ShownOpponentNames> LoadAsync(
        IEnumerable<StoredOpponent> opponents, CancellationToken cancellationToken)
    {
        StoredOpponent[] wanted = [.. opponents.Where(opponent => opponent.EntryId is not null)];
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

        return new ShownOpponentNames(renamed, accesses);
    }
}
