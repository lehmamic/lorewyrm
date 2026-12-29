namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowOptionPageResponse(
    IReadOnlyList<WorkflowOptionResponse> Items,
    int Total,
    int Offset,
    bool HasMore);
