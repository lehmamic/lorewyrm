namespace DmTool.Application.Compendium;

public sealed record CompendiumFacetResponse(
    string Key, string Label, IReadOnlyList<CompendiumFacetValueResponse> Values, bool IsMain);
