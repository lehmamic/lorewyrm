namespace DmTool.Domain.Compendium;

public static class BookRanking
{
    public static IReadOnlyList<IReadOnlySet<BookId>> ByDate(IEnumerable<DatedBook> books) =>
        [.. books.GroupBy(book => book.Day).OrderByDescending(day => day.Key).Select(IReadOnlySet<BookId> (day) => IdsOf(day))];

    public static IReadOnlyList<IReadOnlySet<BookId>> InOrder(
        IReadOnlyCollection<DatedBook> books, IReadOnlyList<BookId> order)
    {
        var ranked = order.SelectMany(id => books.Where(book => book.Id == id)).ToArray();
        var gaps = books.Except(ranked)
            .ToLookup(book => Array.FindIndex(ranked, book.Beats) is var index and >= 0 ? index : ranked.Length);

        return
        [
            .. ranked.SelectMany((book, index) => ByDate(gaps[index]).Append(IdsOf([book]))),
            .. ByDate(gaps[ranked.Length]),
        ];
    }

    private static HashSet<BookId> IdsOf(IEnumerable<DatedBook> books) => [.. books.Select(book => book.Id)];
}
