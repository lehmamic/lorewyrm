namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowValueResponse(
    string Key,
    string Label,
    int? Min,
    int? Max,
    int? Value);
