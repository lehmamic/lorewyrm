using DmTool.Domain.Compendium;

namespace DmTool.Domain.Articles;

public sealed record LootItem
{
    public const int TextMaxLength = 200;

    private LootItem(CompendiumEntryId? entryId, string? text)
    {
        EntryId = entryId;
        Text = text;
    }

    public CompendiumEntryId? EntryId { get; }

    public string? Text { get; }

    public static LootItem OfEntry(CompendiumEntryId id) => new(id, null);

    public static LootItem OfText(string text) => new(null, Domain.Text.Required(text, TextMaxLength, "text of a loot item"));
}
