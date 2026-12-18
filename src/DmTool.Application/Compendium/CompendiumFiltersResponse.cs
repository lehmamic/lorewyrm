namespace DmTool.Application.Compendium;

public sealed record CompendiumFiltersResponse(
    IReadOnlyList<CompendiumTypeResponse> Types, IReadOnlyList<CompendiumFacetResponse> Facets);
