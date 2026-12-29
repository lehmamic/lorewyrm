namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowTargetResponse(
    string Key,
    string Label,
    bool IsAvailable,
    string? Reason,
    int? Assigned = null,
    int? Value = null,
    int? Spent = null,
    int? Min = null,
    IReadOnlyList<int>? Costs = null);
