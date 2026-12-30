using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record LayerFacetDataDocument(string PackId, List<string> FacetValues, string? Data = null)
{
    public LayerFacetData ToFacetData() =>
        new(ContentPackId.From(PackId), [.. FacetValues.Select(CompendiumEntryDocument.ToFacet)], Data);
}
