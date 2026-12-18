namespace DmTool.Application.Abstractions.Persistence;

public sealed record FacetFilter(string Key, IReadOnlyList<string> Values);
