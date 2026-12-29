using DmTool.Domain.Articles;

namespace DmTool.Domain.Compendium;

internal static class EntryReferenceMapping
{
    public static string? Markdown(this EntryReferenceMap map, string path, string? value, int maxLength) =>
        value is null ? null : map(path, EntryReferenceForm.Markdown, value, maxLength);

    public static CompendiumEntryId Entry(this EntryReferenceMap map, string path, CompendiumEntryId id)
    {
        var mapped = map(path, EntryReferenceForm.Id, id.Value);
        return mapped == id.Value ? id : CompendiumEntryId.From(mapped);
    }

    public static IReadOnlyList<LootItem> Loot(this EntryReferenceMap map, string path, IReadOnlyList<LootItem> loot)
    {
        LootItem[] mapped = [.. loot.Select((item, index) => map.LootItem($"{path}.{index}", item))];
        return mapped.SequenceEqual(loot) ? loot : mapped;
    }

    private static LootItem LootItem(this EntryReferenceMap map, string path, LootItem item)
    {
        if (item.EntryId is { } id)
        {
            var entry = map.Entry($"{path}.entry", id);
            return entry == id ? item : Articles.LootItem.OfEntry(entry, item.Count);
        }

        var text = map.Markdown($"{path}.text", item.Text, Articles.LootItem.TextMaxLength);
        return text is null || text == item.Text ? item : Articles.LootItem.OfText(text);
    }
}
