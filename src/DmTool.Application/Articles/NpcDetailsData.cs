namespace DmTool.Application.Articles;

public sealed record NpcDetailsData(
    string? Appearance = null,
    string? Background = null,
    string? Motivation = null,
    string? Relationships = null,
    string? Rumours = null,
    string? Secret = null,
    NpcStatblockData? Statblock = null,
    IReadOnlyList<LootItemData>? Loot = null);
