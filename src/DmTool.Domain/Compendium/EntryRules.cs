namespace DmTool.Domain.Compendium;

public sealed record EntryRules(
    string? Data,
    string? Choices,
    string? Grants,
    string? Rolls,
    string? Progression,
    string? Prerequisites,
    string? Params,
    string? Capacity);
