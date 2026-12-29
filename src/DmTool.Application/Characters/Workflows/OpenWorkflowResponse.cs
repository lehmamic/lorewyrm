namespace DmTool.Application.Characters.Workflows;

public sealed record OpenWorkflowResponse(
    string WorkflowId,
    string Label,
    string StepId);
