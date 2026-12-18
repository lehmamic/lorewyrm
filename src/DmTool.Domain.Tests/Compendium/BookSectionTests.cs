using DmTool.Domain.Compendium;
using DmTool.Testing;

namespace DmTool.Domain.Tests.Compendium;

public sealed class BookSectionTests
{
    [Fact]
    public void ASectionIdNamesBookChapterAndSection()
    {
        var id = BookSectionId.Of(BookId.From("dnd-2024:phb-2024"), "spells", "fire");

        Assert.Equal("dnd-2024:phb-2024:spells:fire", id.Value);
        Assert.Equal(("dnd-2024:phb-2024", "spells", "fire"), (id.BookId.Value, id.Chapter, id.Section));
    }

    [Theory]
    [InlineData("")]
    [InlineData("dnd-2024:phb-2024:spells")]
    [InlineData("dnd-2024:phb-2024:spells:Fire")]
    [InlineData("dnd-2024:phb-2024:spells:fire:bolt")]
    public void RejectsAMalformedSectionId(string value) => Assert.False(BookSectionId.TryFrom(value, out _));

    [Fact]
    public void ABookSectionIsOpenWithItsBookAndAnSrdSectionAlways()
    {
        var book = BookSectionFactory.Section();
        var access = new SourceAccess(new HashSet<BookId> { book.Id.BookId });

        Assert.Equal((false, true), (book.IsOpen(SourceAccess.OnlyOpen), book.IsOpen(access)));
        Assert.True(BookSectionFactory.Section(kind: SourceKind.Srd).IsOpen(SourceAccess.OnlyOpen));
    }

    [Fact]
    public void RejectsANegativePosition() =>
        Assert.Throws<DomainException>(() => BookSectionFactory.Section(position: -1));

    [Theory]
    [InlineData("## Harbour\n\nFish, **fog** and [smugglers](entry:a:b:c).", "Harbour Fish, fog and smugglers.")]
    [InlineData("![A toad](images/toad.png)\n\n> Quote\n\n- one\n- two", "Quote one two")]
    [InlineData("| School | Focus |\n| --- | :---: |\n| Fire | Heat |", "School Focus Fire Heat")]
    [InlineData("School | Focus\r\n:--- | ---:\r\nFire | Heat", "School Focus Fire Heat")]
    [InlineData("Above\n\n---\n\n# Below", "Above Below")]
    [InlineData("snake_case and _emphasis_", "snake_case and emphasis")]
    public void PlainTextLeavesOutTheMarkup(string markdown, string expected) =>
        Assert.Equal(expected, BookPlainText.Of(markdown));

    [Fact]
    public void ASnippetShowsTheWordsAroundTheHit()
    {
        var text = string.Join(' ', Enumerable.Repeat("before", 30)) + " lantern " + string.Join(' ', Enumerable.Repeat("after", 30));

        var snippet = BookPlainText.Snippet(text, "LANTERN", 20);

        Assert.Equal("…before before lantern after after after…", snippet);
        Assert.Equal("short text", BookPlainText.Snippet("short text", "text"));
        Assert.Equal("short text", BookPlainText.Snippet("short text", "title only"));
    }

    [Fact]
    public async Task ALongRunOfDashesBeforeTextIsReadQuickly()
    {
        var line = new string('-', 5_000) + " end";

        var text = await Task.Run(() => BookPlainText.Of(line), TestContext.Current.CancellationToken)
            .WaitAsync(TimeSpan.FromSeconds(5), TestContext.Current.CancellationToken);

        Assert.Equal(line, text);
    }

    [Fact]
    public void ASnippetShowsAHitInsideALongToken()
    {
        var token = new string('a', 200) + "lantern" + new string('b', 193);

        Assert.Equal(
            "…" + new string('a', 20) + "lantern" + new string('b', 20) + "…",
            BookPlainText.Snippet($"before {token} after", "lantern", 20));
    }
}
