using DmTool.Application.Articles;
using DmTool.Domain.Encounters;

namespace DmTool.Application.Encounters;

public sealed record CombatantResponse(
    Guid Id,
    string Name,
    string? EntryId,
    Guid? StatblockId,
    Guid? NpcId,
    CombatantSide Side,
    int Quantity,
    IReadOnlyList<LootItemResponse> Loot);
