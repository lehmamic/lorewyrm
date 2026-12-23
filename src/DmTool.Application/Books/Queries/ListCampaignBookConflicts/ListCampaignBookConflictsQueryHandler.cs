using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Compendium;
using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Books.Queries.ListCampaignBookConflicts;

public sealed class ListCampaignBookConflictsQueryHandler(
    ICampaignRepository campaigns,
    ICompendiumRepository compendium,
    CompendiumEntryLookup lookup,
    BookCatalog catalog,
    ICompendiumSourceAccess sourceAccess,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignBookConflictsQuery, IReadOnlyList<BookConflictResponse>>
{
    public async ValueTask<IReadOnlyList<BookConflictResponse>> Handle(
        ListCampaignBookConflictsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var system = campaign.RuleSystemId;
        var access = await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken);
        if (access.OpenSourcesOf(system).Count < 2)
        {
            return [];
        }

        var candidates = await compendium.ListIdsInSeveralBooksAsync(system, access, cancellationToken);
        var entries = (await lookup.FindAsync(candidates, cancellationToken)).Values.DistinctBy(entry => entry.Id);
        var names = (await catalog.ListAsync(cancellationToken))
            .Where(book => book.Id.SystemId == system)
            .ToDictionary(book => book.Id.Source, book => book.NameIn(query.Locale), StringComparer.Ordinal);

        string NameOf(string source) => names.GetValueOrDefault(source, source);

        return
        [
            .. entries
                .SelectMany(entry => entry.FindContradictions(access, EntryRulesHash.Of), (entry, found) => (Id: entry.Id.Value, Found: found))
                .GroupBy(entry => (Shown: entry.Found.Shown.Source, Replaced: entry.Found.Replaced.Source))
                .OrderBy(pair => access.TierOf(BookId.Of(system, pair.Key.Shown)))
                .ThenBy(pair => NameOf(pair.Key.Shown), StringComparer.Ordinal)
                .ThenBy(pair => access.TierOf(BookId.Of(system, pair.Key.Replaced)))
                .ThenBy(pair => NameOf(pair.Key.Replaced), StringComparer.Ordinal)
                .Select(pair => new BookConflictResponse(
                    BookId.Of(system, pair.Key.Shown).Value,
                    NameOf(pair.Key.Shown),
                    BookId.Of(system, pair.Key.Replaced).Value,
                    NameOf(pair.Key.Replaced),
                    [
                        .. pair
                            .Select(entry => new ConflictingEntryResponse(
                                entry.Id,
                                entry.Found.Shown.Name.Resolve(query.Locale, entry.Found.Shown.Layer.OriginalLanguage).Text))
                            .OrderBy(entry => entry.Name, StringComparer.CurrentCultureIgnoreCase)
                            .ThenBy(entry => entry.EntryId, StringComparer.Ordinal),
                    ])),
        ];
    }
}
