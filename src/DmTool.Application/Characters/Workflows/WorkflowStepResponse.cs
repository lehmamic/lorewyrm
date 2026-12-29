namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowStepResponse(
    string Id,
    string Label,
    string? Description,
    string Kind,
    IReadOnlyList<WorkflowChoiceResponse> Choices,
    WorkflowOptionPageResponse? Entries,
    IReadOnlyList<WorkflowValueResponse> Values,
    IReadOnlyList<WorkflowFieldResponse> Fields,
    WorkflowShopResponse? Shop,
    IReadOnlyList<WorkflowNamedResponse> Gains,
    IReadOnlyList<StepIssue> Problems);
