namespace DmTool.Application.Characters.Workflows;

public sealed record WorkflowChoiceResponse(
    string Key,
    string Label,
    string? Description,
    string Type,
    IReadOnlyList<string> Takes,
    bool IsOptional,
    int Missing,
    IReadOnlyList<WorkflowNamedResponse> Chosen,
    WorkflowOptionPageResponse? Options = null,
    int? Min = null,
    int? Max = null,
    IReadOnlyList<WorkflowTargetResponse>? Targets = null,
    IReadOnlyList<IReadOnlyList<int>>? Patterns = null,
    IReadOnlyList<string>? Dice = null,
    string? Arrange = null,
    bool? AllowPick = null,
    IReadOnlyList<int>? Rolls = null,
    int? Budget = null,
    int? Remaining = null);
