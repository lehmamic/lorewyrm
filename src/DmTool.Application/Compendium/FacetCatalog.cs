using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class FacetCatalog(IContentPackRepository packs)
{
    internal async Task<FacetLabels> LoadAsync(string locale, CancellationToken cancellationToken) =>
        new(
            [
                .. (await packs.ListAsync(cancellationToken))
                    .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)
                    .SelectMany(pack => pack.Facets.Select(facet => new CatalogFacet(pack.SystemId, facet, pack.OriginalLanguage)))
                    .DistinctBy(facet => (facet.SystemId, facet.Definition.Type, facet.Definition.Key)),
            ],
            locale);
}
