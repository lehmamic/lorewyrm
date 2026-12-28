using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record LootItemDocument(string? EntryId, string? Text, int? Carriers = null)
{
    public static LootItemDocument From(LootItem item) => new(item.EntryId?.Value, item.Text);

    public LootItem ToLootItem() =>
        EntryId is { } entryId ? LootItem.OfEntry(CompendiumEntryId.From(entryId)) : LootItem.OfText(Text!);
}
