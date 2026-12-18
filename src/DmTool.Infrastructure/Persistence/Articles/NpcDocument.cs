using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record NpcDocument(
    string? Appearance,
    string? Background,
    string? Motivation,
    string? Relationships,
    string? Rumours,
    string? Secret,
    string? StatblockEntryId,
    StatblockId? StatblockId,
    IReadOnlyList<LootItemDocument> Loot)
{
    public static NpcDocument From(NpcDetails npc) =>
        new(
            npc.Appearance,
            npc.Background,
            npc.Motivation,
            npc.Relationships,
            npc.Rumours,
            npc.Secret?.Value,
            npc.Statblock?.Value.EntryId?.Value,
            npc.Statblock?.Value.StatblockId,
            [.. npc.Loot.Value.Select(LootItemDocument.From)]);

    public NpcDetails ToNpcDetails() =>
        new(
            Appearance,
            Background,
            Motivation,
            Relationships,
            Rumours,
            Secret,
            StatblockEntryId is { } entryId ? NpcStatblock.OfEntry(CompendiumEntryId.From(entryId))
            : StatblockId is { } statblockId ? NpcStatblock.OfStatblock(statblockId)
            : null,
            [.. (Loot ?? []).Select(item => item.ToLootItem())]);
}
