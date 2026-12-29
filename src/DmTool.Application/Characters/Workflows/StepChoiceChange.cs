namespace DmTool.Application.Characters.Workflows;

public sealed record StepChoiceChange(
    string Key,
    IReadOnlyList<string>? Options = null,
    IReadOnlyList<string>? Entries = null,
    IReadOnlyDictionary<string, int>? Assign = null,
    IReadOnlyList<int>? Rolls = null,
    IReadOnlyDictionary<string, int>? Spend = null);
