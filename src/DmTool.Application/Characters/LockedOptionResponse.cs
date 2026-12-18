namespace DmTool.Application.Characters;

public sealed record LockedOptionResponse(
    string Id, string Name, string? Type, IReadOnlyList<string> Books, bool IsChosen, bool IsItem);
