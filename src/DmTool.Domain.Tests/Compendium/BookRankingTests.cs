using DmTool.Domain.Compendium;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Compendium;

public sealed class BookRankingTests
{
    [Fact]
    public void TheNewestComesFirstTiesStayTogetherAndNoDateIsLast() =>
        Assert.Equal(
            "new | mid-a mid-b | none-a none-b",
            Show(BookRanking.ByDate([Of("none-a"), Of("mid-a", "2024-09"), Of("new", "2025-11-11"), Of("mid-b", "2024-09-01"), Of("none-b")])));

    [Fact]
    public void AnEmptyOrderIsTheOrderByDate() =>
        Assert.Equal("new | old", Show(BookRanking.InOrder([Of("old", "2014-08"), Of("new", "2024-09")], [])));

    [Fact]
    public void TheOrderWinsOverTheDate() =>
        Assert.Equal("old | new", Show(BookRanking.InOrder([Of("new", "2024-09"), Of("old", "2014-08")], [Id("old"), Id("new")])));

    [Fact]
    public void ABookWithoutARankGoesBeforeTheFirstBookItBeats() =>
        Assert.Equal(
            "old | added | mid | undated | late",
            Show(BookRanking.InOrder(
                [Of("mid", "2020-01"), Of("old", "2024-01"), Of("undated"), Of("added", "2022-01"), Of("late", days: 1)],
                [Id("old"), Id("mid"), Id("undated")])));

    [Fact]
    public void OfTwoEqualDatesThePackImportedFirstBeatsTheOther() =>
        Assert.Equal(
            "first | ranked | second",
            Show(BookRanking.InOrder(
                [Of("ranked", "2024-01", days: 1), Of("first", "2024-01"), Of("second", "2024-01", days: 2)], [Id("ranked")])));

    [Fact]
    public void BooksInTheSameGapStaySortedByDate() =>
        Assert.Equal(
            "newer | new | ranked",
            Show(BookRanking.InOrder([Of("new", "2024-01"), Of("newer", "2025-01"), Of("ranked", "2020-01")], [Id("ranked")])));

    [Fact]
    public void ARankedBookThatIsClosedIsLeftOut() =>
        Assert.Equal("open", Show(BookRanking.InOrder([Of("open")], [Id("closed"), Id("open")])));

    private static string Show(IEnumerable<IReadOnlySet<BookId>> tiers) =>
        string.Join(" | ", tiers.Select(tier => string.Join(' ', tier.Select(book => book.Source).Order(StringComparer.Ordinal))));

    private static BookId Id(string source) => BookId.From($"dnd-2024:{source}");

    private static DatedBook Of(string source, string? published = null, int days = 0) =>
        new(
            new PackBook(
                Id(source), ContentPackId.From("pack"), SourceKind.Book, PackOrigin.ContentPack, WorldFactory.CreatedAt + Duration.FromDays(days)),
            published is null ? null : PublicationDate.From(published));
}
