namespace DmTool.Application.Characters.Play;

public sealed record CharacterCompletionResponse(
    Guid CharacterId,
    string? Name,
    int Level,
    IReadOnlyList<PlayResourceResponse> Resources,
    IReadOnlyList<PlayValueResponse> Calculated,
    bool IsOutOfDate);
