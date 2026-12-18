namespace DmTool.Application.Compendium;

public sealed record EntryFacetResponse(string Key, string Label, IReadOnlyList<string> Values);
