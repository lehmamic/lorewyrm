namespace DmTool.Application.Characters.Workflows;

public sealed record CharacterWorkflowsResponse(
    Guid CharacterId,
    IReadOnlyList<WorkflowSummaryResponse> Workflows,
    OpenWorkflowResponse? Open);
