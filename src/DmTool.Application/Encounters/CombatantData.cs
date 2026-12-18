using DmTool.Application.Articles;
using DmTool.Domain.Articles;
using DmTool.Domain.Encounters;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Encounters;

public sealed record CombatantData(
    CombatantId? Id,
    string Name,
    string? EntryId,
    StatblockId? StatblockId,
    ArticleId? NpcId,
    CombatantSide Side,
    int Quantity,
    IReadOnlyList<LootItemData>? Loot);
