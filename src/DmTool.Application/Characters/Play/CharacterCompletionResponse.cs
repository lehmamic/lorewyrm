using DmTool.Application.Characters.Workflows;

namespace DmTool.Application.Characters.Play;

public sealed record CharacterCompletionResponse(
    Guid CharacterId,
    string? Name,
    int Level,
    IReadOnlyList<PlayResourceResponse> Resources,
    IReadOnlyList<PlayValueResponse> Calculated,
    bool IsOutOfDate,
    OpenWorkflowResponse? NextLevel = null,
    int? StartLevel = null);
