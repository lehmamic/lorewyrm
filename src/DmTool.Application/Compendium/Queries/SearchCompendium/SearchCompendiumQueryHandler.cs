using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Queries.SearchCompendium;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class SearchCompendiumQueryHandler(
    ICompendiumRepository compendium, ICompendiumSourceAccess sourceAccess, FacetCatalog facetCatalog)
    : IQueryHandler<SearchCompendiumQuery, CompendiumPageResponse>
{
    public async ValueTask<CompendiumPageResponse> Handle(SearchCompendiumQuery query, CancellationToken cancellationToken)
    {
        var systemId = CompendiumSystemIds.Parse(query.SystemId);
        var limit = Math.Clamp(query.Limit, 1, SearchCompendiumQuery.MaxLimit);
        var offset = Math.Max(query.Offset, 0);
        var text = string.IsNullOrWhiteSpace(query.Text) ? null : query.Text.Trim();

        var access = await sourceAccess.GetAsync(query.CampaignId, includeOwnBooks: query.IncludeOwnBooks, cancellationToken);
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
        var labels = await facetCatalog.LoadAsync(query.Locale, cancellationToken);

        return new CompendiumPageResponse(
            [.. page.Entries.Select(entry => entry.ToResponse(access, query.Locale, labels))],
            page.TotalCount,
            offset,
            offset + page.Entries.Count < page.TotalCount);
    }
}
