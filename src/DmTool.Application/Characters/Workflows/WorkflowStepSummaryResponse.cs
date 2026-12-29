namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowStepSummaryResponse(
    string Id,
    string Label,
    bool IsCurrent,
    int Problems);
