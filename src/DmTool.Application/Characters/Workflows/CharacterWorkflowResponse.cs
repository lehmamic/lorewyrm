namespace DmTool.Application.Characters.Workflows;

public sealed record CharacterWorkflowResponse(
    Guid CharacterId,
    string? Name,
    WorkflowSummaryResponse Workflow,
    IReadOnlyList<WorkflowStepSummaryResponse> Steps,
    WorkflowStepResponse Step,
    int Level,
    int StartLevel);
