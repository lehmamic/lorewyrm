namespace DmTool.Application.Characters.Play;

// IsEquipped is null for an item that cannot be equipped
public sealed record PlayItemResponse(
    string Id,
    string Name,
    string? EntryId,
    int Quantity,
    bool? IsEquipped,
    string? Slot,
    string? Note,
    IReadOnlyList<PlayItemStateResponse> States);
