using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

public sealed record LayerFacetData(ContentPackId PackId, IReadOnlyList<EntryFacet> Facets, string? Data);
