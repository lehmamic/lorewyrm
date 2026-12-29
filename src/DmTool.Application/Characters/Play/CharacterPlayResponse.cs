namespace DmTool.Application.Characters.Play;

public sealed record CharacterPlayResponse(
    Guid CharacterId,
    IReadOnlyList<PlayItemResponse> Items,
    IReadOnlyList<PlayResourceResponse> Resources,
    IReadOnlyList<PlayValueResponse> Values,
    IReadOnlyList<PlayConditionResponse> Conditions,
    string? Notes,
    IReadOnlyList<PlayNoteGroupResponse>? NoteGroups,
    IReadOnlyList<PlayValueResponse> Calculated,
    IReadOnlyList<PlayAttackResponse> Attacks,
    bool IsEquipmentLocked,
    bool IsOutOfDate);
