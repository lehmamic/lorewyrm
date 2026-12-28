namespace DmTool.Application.Compendium;

public sealed record ListedEntry(string Id, string Type, IReadOnlyList<string> Tags, string? Data, string Name);
