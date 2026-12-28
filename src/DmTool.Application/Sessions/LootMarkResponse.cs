namespace DmTool.Application.Sessions;

public sealed record LootMarkResponse(
    Guid FighterId, string? EntryId, string? Text, int Number, IReadOnlyList<int> Rolls, bool IsHandedOut, Guid? CharacterId);
