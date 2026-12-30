namespace DmTool.Domain.Compendium;

public sealed record EntryRules(
    string? Data,
    string? Choices,
    string? Grants,
    string? Rolls,
    string? Progression,
    string? Prerequisites,
    string? Params,
    string? Capacity,
    string? Contents = null,
    string? RollTable = null)
{
    public static EntryRules None { get; } = new(null, null, null, null, null, null, null, null);
}
