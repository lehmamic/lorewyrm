namespace DmTool.Application.Articles;

public sealed record NpcStatblockResponse(
    string? EntryId, Guid? StatblockId, Guid? CharacterId, IReadOnlyList<NpcStatblockChoiceResponse> Choices);
