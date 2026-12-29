using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record LootItemDocument(string? EntryId, string? Text, int? Carriers = null, int? Count = null)
{
    public static LootItemDocument From(LootItem item) =>
        new(item.EntryId?.Value, item.Text, Count: item.Count == 1 ? null : item.Count);

    public LootItem ToLootItem() =>
        EntryId is { } entryId ? LootItem.OfEntry(CompendiumEntryId.From(entryId), Count ?? 1) : LootItem.OfText(Text!);
}
