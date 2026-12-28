namespace DmTool.Domain.Compendium;

public sealed record FacetDefinition(
    string Type, string Key, LocalizedText Label, IReadOnlyList<FacetValueLabel> Values, string? EntryType = null);
