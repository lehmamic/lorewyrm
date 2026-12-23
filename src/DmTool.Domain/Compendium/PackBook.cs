using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed record PackBook(BookId BookId, ContentPackId PackId, SourceKind Kind, PackOrigin Origin, Instant? FirstImportedAt)
{
    public static IComparer<PackBook> Precedence { get; } = Comparer<PackBook>.Create(Compare);

    private bool IsSrdOfThePlugin => Kind == SourceKind.Srd && Origin == PackOrigin.Plugin;

    public static PackBook Of(BookId bookId, ContentPackId packId, SourceKind kind, ContentPack? installed) =>
        new(bookId, packId, kind, installed?.Origin ?? PackOrigin.ContentPack, installed?.FirstImportedAt);

    public static IReadOnlyDictionary<BookId, ContentPackId> Shown(IEnumerable<PackBook> candidates, SourceAccess access) =>
        candidates.Where(book => access.IsUnlocked(book.BookId, book.Kind))
            .GroupBy(book => book.BookId)
            .ToDictionary(book => book.Key, book => book.Min(Precedence)!.PackId);

    private static int Compare(PackBook first, PackBook second)
    {
        var byPlugin = second.IsSrdOfThePlugin.CompareTo(first.IsSrdOfThePlugin);
        if (byPlugin != 0)
        {
            return byPlugin;
        }

        var byDate = (first.FirstImportedAt ?? Instant.MaxValue).CompareTo(second.FirstImportedAt ?? Instant.MaxValue);
        return byDate != 0 ? byDate : string.CompareOrdinal(first.PackId.Value, second.PackId.Value);
    }
}
