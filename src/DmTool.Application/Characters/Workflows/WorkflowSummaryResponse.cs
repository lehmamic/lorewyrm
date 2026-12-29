namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowSummaryResponse(
    string Id,
    string Label,
    string? Kind,
    bool IsAvailable);
