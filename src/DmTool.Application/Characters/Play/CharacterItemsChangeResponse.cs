namespace DmTool.Application.Characters.Play;

public sealed record CharacterItemsChangeResponse(
    Guid CharacterId,
    IReadOnlyList<PlayItemResponse> Changed,
    IReadOnlyList<PlayItemResponse> Removed,
    IReadOnlyList<CalculatedChangeResponse> Calculated,
    IReadOnlyList<PlayAttackResponse> AttacksAdded,
    IReadOnlyList<PlayAttackResponse> AttacksRemoved,
    bool IsOutOfDate);
