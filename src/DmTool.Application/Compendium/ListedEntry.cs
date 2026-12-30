namespace DmTool.Application.Compendium;

public sealed record ListedEntry(
    string Id, string Type, IReadOnlyList<string> Tags, IReadOnlyDictionary<string, double> SortValues, string Name);
