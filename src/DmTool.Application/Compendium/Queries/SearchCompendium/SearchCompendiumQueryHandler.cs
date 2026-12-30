using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Compendium.Queries.SearchCompendium;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class SearchCompendiumQueryHandler(
    ICompendiumRepository compendium,
    CompendiumEntryLookup lookup,
    EntryReplacementCatalog replacements,
    ICompendiumSourceAccess sourceAccess,
    FacetCatalog facetCatalog,
    RarityCatalog rarityCatalog,
    EntryListOrderCatalog listOrders)
    : IQueryHandler<SearchCompendiumQuery, CompendiumPageResponse>
{
    public async ValueTask<CompendiumPageResponse> Handle(SearchCompendiumQuery query, CancellationToken cancellationToken)
    {
        var systemId = CompendiumSystemIds.Parse(query.SystemId);
        var limit = Math.Clamp(query.Limit, 1, SearchCompendiumQuery.MaxLimit);
        var offset = Math.Max(query.Offset, 0);
        var text = string.IsNullOrWhiteSpace(query.Text) ? null : query.Text.Trim();

        var access = await sourceAccess.GetAsync(query.CampaignId, query.Scope, cancellationToken);
        var renamed = await replacements.LoadAsync(systemId, plugin: null, cancellationToken);
        var labels = await facetCatalog.LoadAsync([systemId], query.Locale, cancellationToken);
        SearchCompendiumFacet[] filters = [.. (query.Facets ?? []).Where(facet => facet.Values.Count > 0)];
        var named = await EntryTargets.LoadAsync(
            lookup,
            filters.Where(facet => labels.NamesEntries(systemId, facet.Key)).SelectMany(facet => facet.Values),
            access,
            query.Locale,
            cancellationToken);
        IReadOnlyList<string> types = query.Types ?? [];
        var isNarrowed = text is not null || filters.Length > 0 || query.Tags is { Count: > 0 } || query.AnyTags is { Count: > 0 }
            || query.OnlyRollTables;
        var order = await listOrders.LoadAsync(systemId, types, query.CampaignId, cancellationToken);
        var page = await compendium.SearchAsync(
            new CompendiumSearch(
                systemId,
                access,
                types,
                text,
                offset,
                limit,
                [
                    .. filters.Select(facet => new FacetFilter(
                        facet.Key,
                        labels.NamesEntries(systemId, facet.Key) ? IdsOfOpen(facet.Values, named, renamed) : facet.Values)),
                ],
                query.Locale,
                query.Tags,
                query.AnyTags,
                order,
                HideUnlisted: query.HideUnlisted && !isNarrowed,
                OnlyRollTables: query.OnlyRollTables),
            cancellationToken);
        var rarities = await rarityCatalog.LoadAsync(page.Entries, query.CampaignId, query.Locale, cancellationToken);

        var entries = await lookup.RewriteAsync(page.Entries, cancellationToken);
        var targets = await EntryTargets.LoadAsync(
            lookup, labels.EntryValues(entries.Select(entry => entry.Read(access))), access, query.Locale, cancellationToken);

        return new CompendiumPageResponse(
            [.. entries.Select(entry => entry.ToResponse(access, query.Locale, labels, targets, rarities, renamed.ReplacedBy(entry.Id)))],
            page.TotalCount,
            offset,
            offset + page.Entries.Count < page.TotalCount);
    }

    private static IReadOnlyList<string> IdsOfOpen(IReadOnlyList<string> values, EntryTargets targets, EntryReplacements renamed) =>
    [
        .. values.Select(targets.Find)
            .OfType<EntryTarget>()
            .SelectMany(target => renamed.ReplacedBy(CompendiumEntryId.From(target.Id)).Prepend(target.Id))
            .Distinct(StringComparer.Ordinal),
    ];
}
