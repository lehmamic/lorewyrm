using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumFilters;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class GetCompendiumFiltersQueryHandler(
    ICompendiumRepository compendium, ICompendiumSourceAccess sourceAccess, FacetCatalog facetCatalog)
    : IQueryHandler<GetCompendiumFiltersQuery, CompendiumFiltersResponse>
{
    public async ValueTask<CompendiumFiltersResponse> Handle(
        GetCompendiumFiltersQuery query, CancellationToken cancellationToken)
    {
        var systemId = CompendiumSystemIds.Parse(query.SystemId);
        var access = await sourceAccess.GetAsync(query.CampaignId, SourceScope.Reader, cancellationToken);
        var counts = await compendium.CountAsync(systemId, access, query.Type, cancellationToken);
        var labels = await facetCatalog.LoadAsync([systemId], query.Locale, cancellationToken);

        return new CompendiumFiltersResponse(
            [
                .. counts.Types.OrderBy(type => type.Key, StringComparer.Ordinal)
                    .Select(type => new CompendiumTypeResponse(type.Key, type.Value)),
            ],
            query.Type is null ? [] : labels.Filters(systemId, query.Type, counts.Facets));
    }
}
