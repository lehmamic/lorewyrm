namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowFieldResponse(
    string Id,
    string Label,
    int MaxLength,
    IReadOnlyList<WorkflowNamedResponse>? Options,
    string Text);
