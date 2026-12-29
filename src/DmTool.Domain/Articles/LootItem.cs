using DmTool.Domain.Compendium;

namespace DmTool.Domain.Articles;

public sealed record LootItem
{
    public const int TextMaxLength = 200;

    public const int MaxCount = 10_000;

    private LootItem(CompendiumEntryId? entryId, string? text, int count)
    {
        EntryId = entryId;
        Text = text;
        Count = count;
    }

    public CompendiumEntryId? EntryId { get; }

    public string? Text { get; }

    // How many of the entry one carrier has, a text says its amount itself.
    public int Count { get; }

    public (CompendiumEntryId? EntryId, string? Text) Key => (EntryId, Text);

    // The same item under the current id of its entry.
    public LootItem Renamed(Func<CompendiumEntryId, CompendiumEntryId> currentId) =>
        EntryId is { } entryId ? new(currentId(entryId), null, Count) : this;

    public static LootItem OfEntry(CompendiumEntryId id, int count = 1) =>
        count is < 1 or > MaxCount
            ? throw new DomainException($"The count of a loot item is 1 to {MaxCount}.")
            : new(id, null, count);

    public static LootItem OfText(string text) =>
        new(null, Domain.Text.Required(text, TextMaxLength, "text of a loot item"), 1);
}
