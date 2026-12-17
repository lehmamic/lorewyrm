using DmTool.Domain.Compendium;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class CompendiumTextSelectionTests
{
    private static readonly SourceAccess WithBook = new(new HashSet<string> { Book });

    private static readonly EntryVariant SrdVariant =
        new(Srd, SourceKind.Srd, null, Text("Open text.", "Offener Text."));

    [Fact]
    public void ShowsTheBookTextWhenTheBookIsUnlocked()
    {
        var text = Entry(variants: [SrdVariant]).SelectText(WithBook);

        Assert.Equal(Book, text.Source);
        Assert.Equal("Book text.", text.Description!.Texts["en"]);
        Assert.False(text.Restricted);
    }

    [Fact]
    public void ShowsTheSrdVariantWhenOnlyTheSrdIsOpen()
    {
        var text = Entry(variants: [SrdVariant]).SelectText(SourceAccess.OnlyOpen);

        Assert.Equal(Srd, text.Source);
        Assert.Equal("Offener Text.", text.Description!.Texts["de"]);
        Assert.Equal("Ember Dart", text.Name.Texts["en"]);
    }

    [Fact]
    public void ShowsTheMainTextOfAnSrdEntryWithoutVariant()
    {
        var entry = Entry(sources: [new EntrySource(Book, SourceKind.Book, 1), new EntrySource(Srd, SourceKind.Srd, null)]);

        var text = entry.SelectText(SourceAccess.OnlyOpen);

        Assert.Equal(Srd, text.Source);
        Assert.Equal("Book text.", text.Description!.Texts["en"]);
    }

    [Fact]
    public void ShowsOnlyTheNameOfABookEntryThatIsLocked()
    {
        var text = Entry().SelectText(SourceAccess.OnlyOpen);

        Assert.True(text.Restricted);
        Assert.Null(text.Description);
        Assert.Equal("Glutpfeil", text.Name.Texts["de"]);
    }

    [Fact]
    public void ShowsTheImageOnlyWhenThePrimarySourceIsUnlocked()
    {
        var entry = Entry(image: Image());

        Assert.True(entry.ShowsImage(WithBook));
        Assert.False(entry.ShowsImage(SourceAccess.OnlyOpen));
    }

    [Fact]
    public void NeedsASource() =>
        Assert.Throws<DomainException>(() => Entry(sources: []));

    [Fact]
    public void KeepsTheFirstRemovalTime()
    {
        var entry = Entry();
        var first = NodaTime.Instant.FromUtc(2026, 1, 1, 0, 0);

        entry.MarkRemoved(first);
        entry.MarkRemoved(first.PlusTicks(1));

        Assert.Equal(first, entry.RemovedAt);
    }
}
