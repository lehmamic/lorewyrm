namespace DmTool.Application.Articles;

public sealed record NpcDetailsResponse(
    string? Appearance,
    string? Background,
    string? Motivation,
    string? Relationships,
    string? Rumours,
    string? Secret,
    NpcStatblockResponse? Statblock,
    IReadOnlyList<LootItemResponse>? Loot,
    NpcVitalsResponse? Vitals);
