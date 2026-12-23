using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Queries.SearchCompendium;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class SearchCompendiumQueryHandler(
    ICompendiumRepository compendium,
    CompendiumEntryLookup lookup,
    EntryReplacementCatalog replacements,
    ICompendiumSourceAccess sourceAccess,
    FacetCatalog facetCatalog,
    RarityCatalog rarityCatalog)
    : IQueryHandler<SearchCompendiumQuery, CompendiumPageResponse>
{
    public async ValueTask<CompendiumPageResponse> Handle(SearchCompendiumQuery query, CancellationToken cancellationToken)
    {
        var systemId = CompendiumSystemIds.Parse(query.SystemId);
        var limit = Math.Clamp(query.Limit, 1, SearchCompendiumQuery.MaxLimit);
        var offset = Math.Max(query.Offset, 0);
        var text = string.IsNullOrWhiteSpace(query.Text) ? null : query.Text.Trim();

        var access = await sourceAccess.GetAsync(query.CampaignId, query.Scope, cancellationToken);
        var page = await compendium.SearchAsync(
            new CompendiumSearch(
                systemId,
                access,
                query.Types ?? [],
                text,
                offset,
                limit,
                [
                    .. (query.Facets ?? [])
                        .Where(facet => facet.Values.Count > 0)
                        .Select(facet => new FacetFilter(facet.Key, facet.Values)),
                ],
                query.Locale,
                query.Tags,
                query.AnyTags),
            cancellationToken);
        var labels = await facetCatalog.LoadAsync([systemId], query.Locale, cancellationToken);
        var rarities = await rarityCatalog.LoadAsync(page.Entries, query.CampaignId, query.Locale, cancellationToken);

        var renamed = await replacements.LoadAsync(systemId, plugin: null, cancellationToken);
        var entries = await lookup.RewriteAsync(page.Entries, cancellationToken);

        return new CompendiumPageResponse(
            [.. entries.Select(entry => entry.ToResponse(access, query.Locale, labels, rarities, renamed.ReplacedBy(entry.Id)))],
            page.TotalCount,
            offset,
            offset + page.Entries.Count < page.TotalCount);
    }
}
