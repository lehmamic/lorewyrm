using DmTool.Domain.Compendium;
using DmTool.Testing;
using NodaTime;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class CompendiumEntryTests
{
    private const string Dart = "dnd-2024:spell:ember-dart";
    private const string SecondBook = "second-book";

    private static readonly SourceAccess WithBook = Open(Book);

    private static readonly EntryVariant SrdVariant =
        new(Srd, SourceKind.Srd, null, Text("Open text.", "Offener Text."));

    [Fact]
    public void ShowsTheBookTextWhenTheBookIsUnlocked()
    {
        var reading = Entry(variants: [SrdVariant]).Read(WithBook);

        Assert.Equal(Book, reading.TextSource);
        Assert.Equal("Book text.", reading.Description!.Texts["en"]);
        Assert.False(reading.Restricted);
    }

    [Fact]
    public void ShowsTheSrdVariantWhenOnlyTheSrdIsOpen()
    {
        var reading = Entry(variants: [SrdVariant]).Read(SourceAccess.OnlyOpen);

        Assert.Equal(Srd, reading.TextSource);
        Assert.Equal("Offener Text.", reading.Description!.Texts["de"]);
        Assert.Equal("Ember Dart", reading.Name.Texts["en"]);
    }

    [Theory]
    [InlineData("Open Dart", new string[0])]
    [InlineData("Ember Dart", new[] { Book })]
    [InlineData("Second Dart", new[] { SecondBook })]
    [InlineData("Ember Dart", new[] { SecondBook, Book })]
    public void AVariantBringsItsOwnName(string name, string[] books)
    {
        var entry = Entry(variants:
        [
            SrdVariant with { Name = Text("Open Dart") },
            new EntryVariant(SecondBook, SourceKind.Book, Text("Second Dart"), Text("Second.")),
        ]);

        Assert.Equal(name, entry.Read(Open(books)).Name.Texts["en"]);
    }

    [Fact]
    public void ShowsTheMainTextOfAnSrdEntryWithoutVariant()
    {
        var entry = Entry(sources: [new EntrySource(Book, SourceKind.Book, 1), new EntrySource(Srd, SourceKind.Srd, null)]);

        var reading = entry.Read(SourceAccess.OnlyOpen);

        Assert.Equal(Srd, reading.TextSource);
        Assert.Equal("Book text.", reading.Description!.Texts["en"]);
    }

    [Fact]
    public void ShowsOnlyTheNameAndTheSourcesOfABookEntryThatIsLocked()
    {
        var entry = Entry(image: Image(), tags: ["fire"], facets: [new EntryFacet("level", "0")]);

        var reading = entry.Read(SourceAccess.OnlyOpen);

        Assert.True(reading.Restricted);
        Assert.Equal("Glutpfeil", reading.Name.Texts["de"]);
        Assert.Equal(Book, Assert.Single(reading.Sources).Source);
        Assert.Equal((null, null, EntryRules.None), (reading.Description, reading.Image, reading.Rules));
        Assert.Empty(reading.Tags);
        Assert.Empty(reading.Facets);
    }

    [Fact]
    public void ShowsTheImageOnlyWhenThePrimarySourceIsUnlocked()
    {
        var image = Image();
        var entry = Entry(image: image, variants: [SrdVariant]);

        Assert.Equal(image, entry.Read(WithBook).Image);
        Assert.Null(entry.Read(SourceAccess.OnlyOpen).Image);
        Assert.True(entry.ShowsImage(image.ImageId, WithBook));
        Assert.False(entry.ShowsImage(image.ImageId, SourceAccess.OnlyOpen));
        Assert.False(entry.ShowsImage(Image().ImageId, WithBook));
    }

    [Theory]
    [InlineData("dnd-2024:sample-book", false)]
    [InlineData("dnd-2024:second-book", false)]
    [InlineData("dnd-2024:third-book", true)]
    [InlineData("mausritter:sample-book", true)]
    public void AnEntryInTwoBooksOpensWithEitherOfThemInItsOwnSystem(string openBook, bool locked)
    {
        var entry = Entry(sources: [new EntrySource(Book, SourceKind.Book, 1), new EntrySource(SecondBook, SourceKind.Book, 2)]);

        Assert.Equal(locked, entry.IsLocked(new SourceAccess(new HashSet<BookId> { BookId.From(openBook) })));
    }

    [Fact]
    public void NeedsALayerASourceAndOnlyOneLayerPerPack()
    {
        Assert.Throws<DomainException>(() => Layered(Dart));
        Assert.Throws<DomainException>(() => Entry(sources: []));
        Assert.Throws<DomainException>(() => Layered(Dart, Layer(), Layer()));
    }

    [Fact]
    public void ABookLayerWinsOverTheSrdAndTheSrdIsTheFallback()
    {
        var bookImage = Image();
        var srdImage = Image();
        var entry = Layered(
            Dart,
            SrdLayer(name: Text("Open Dart"), tags: ["open"], image: srdImage, facets: [new EntryFacet("level", "1")], data: "1"),
            Layer(tags: ["book"], image: bookImage, facets: [new EntryFacet("level", "2")], data: "2"));

        var open = entry.Read(WithBook);
        var fallback = entry.Read(SourceAccess.OnlyOpen);

        Assert.Equal(
            ("dnd-2024-sample", Book, "Ember Dart", "2", bookImage),
            (open.PackId.Value, open.TextSource, open.Name.Texts["en"], open.Rules.Data, open.Image));
        Assert.Equal(
            ("dnd-2024-srd", Srd, "Open Dart", "1", srdImage),
            (fallback.PackId.Value, fallback.TextSource, fallback.Name.Texts["en"], fallback.Rules.Data, fallback.Image));
        Assert.Equal(("book", "open"), (Assert.Single(open.Tags), Assert.Single(fallback.Tags)));
        Assert.Equal(("2", "1"), (Assert.Single(open.Facets).Value, Assert.Single(fallback.Facets).Value));
    }

    [Fact]
    public void TheSummaryFollowsTheLayerThatIsRead()
    {
        var entry = Layered(Dart, SrdLayer(summary: Text("Open short.")), Layer(summary: Text("Book short.")));

        Assert.Equal("Book short.", entry.Read(WithBook).Summary!.Texts["en"]);
        Assert.Equal("Open short.", entry.Read(SourceAccess.OnlyOpen).Summary!.Texts["en"]);
    }

    [Fact]
    public void AClosedBookShowsNoSummary() =>
        Assert.Null(Entry(summary: Text("Book short.")).Read(SourceAccess.OnlyOpen).Summary);

    [Fact]
    public void AVariantShowsOnlyItsOwnSummary()
    {
        var without = Entry(variants: [SrdVariant], summary: Text("Book short."));
        var with = Entry(variants: [SrdVariant with { Summary = Text("Open short.") }], summary: Text("Book short."));

        Assert.Null(without.Read(SourceAccess.OnlyOpen).Summary);
        Assert.Equal("Open short.", with.Read(SourceAccess.OnlyOpen).Summary!.Texts["en"]);
        Assert.Equal("Book short.", with.Read(WithBook).Summary!.Texts["en"]);
    }

    [Fact]
    public void TheSourcesNameTheShownLayerFirstAndThenTheOthersOnce()
    {
        var entry = Layered(
            Dart,
            SrdLayer(),
            Layer(sources: [new EntrySource(Book, SourceKind.Book, 1), new EntrySource(Srd, SourceKind.Srd, 9)]),
            Layer("dnd-2024-gone", [new EntrySource(SecondBook, SourceKind.Book, 3)], removedAt: WorldFactory.CreatedAt));

        Assert.Equal([(Book, 1), (Srd, 9)], entry.Read(WithBook).Sources.Select(source => (source.Source, source.Page)));
        Assert.Equal([(Srd, null), (Book, 1)], entry.Read(SourceAccess.OnlyOpen).Sources.Select(source => (source.Source, source.Page)));
    }

    [Fact]
    public void ForTheSrdTheLayerOfThePluginWinsEvenWhenItCameLater()
    {
        var entry = Layered(
            Dart,
            SrdLayer("a-pack", origin: PackOrigin.ContentPack),
            SrdLayer("z-plugin", firstImportedAt: WorldFactory.CreatedAt + Duration.FromDays(1)));

        Assert.Equal("z-plugin", entry.Read(SourceAccess.OnlyOpen).PackId.Value);
    }

    [Theory]
    [InlineData(0, 1, "a-pack")]
    [InlineData(1, 0, "b-pack")]
    [InlineData(0, 0, "a-pack")]
    public void ForABookThePackImportedFirstWinsAndThenItsId(int first, int second, string winner)
    {
        var entry = Layered(
            Dart,
            Layer("b-pack", firstImportedAt: WorldFactory.CreatedAt + Duration.FromDays(second)),
            Layer("a-pack", firstImportedAt: WorldFactory.CreatedAt + Duration.FromDays(first)));

        Assert.Equal(winner, entry.Read(WithBook).PackId.Value);
    }

    [Fact]
    public void ARemovedLayerIsNotShownWhileAnotherOneIsLeft()
    {
        var image = Image();
        var entry = Layered(Dart, SrdLayer(), Layer(image: image, removedAt: WorldFactory.CreatedAt));

        Assert.False(entry.IsRemoved);
        Assert.Null(entry.RemovedAt);
        Assert.Equal(Srd, entry.Read(WithBook).TextSource);
        Assert.False(entry.ShowsImage(image.ImageId, WithBook));
    }

    [Fact]
    public void AnEntryWithOnlyRemovedLayersStaysReadable()
    {
        var last = WorldFactory.CreatedAt + Duration.FromDays(1);
        var entry = Layered(Dart, SrdLayer(removedAt: last), Layer(removedAt: WorldFactory.CreatedAt));

        Assert.True(entry.IsRemoved);
        Assert.Equal(last, entry.RemovedAt);
        Assert.Equal((Book, Srd), (entry.Read(WithBook).TextSource, entry.Read(SourceAccess.OnlyOpen).TextSource));
    }

    [Fact]
    public void ANewLayerReplacesOnlyTheOneOfItsPack()
    {
        var srd = SrdLayer();
        var entry = Layered(Dart, srd, Layer());

        var changed = entry.WithLayer(Layer(hash: "other"));

        Assert.Equal(2, changed.Layers.Count);
        Assert.Same(srd, changed.LayerOf(srd.PackId));
        Assert.Equal("other", changed.LayerOf(ContentPackId.From("dnd-2024-sample"))!.ContentHash);
        Assert.Equal("hash", entry.LayerOf(ContentPackId.From("dnd-2024-sample"))!.ContentHash);
    }

    private static SourceAccess Open(params string[] books) =>
        new(books.Select(book => BookId.From($"dnd-2024:{book}")).ToHashSet());

    [Fact]
    public void TheFormsFollowTheLayerThatIsRead()
    {
        var entry = Layered(Dart, SrdLayer(forms: Forms(["Open Darts"], ["Open"])), Layer(forms: Forms(["Book Darts"], ["Book"])));

        Assert.Equal(["Book Darts", "Book"], entry.Read(WithBook).Forms.All);
        Assert.Equal(["Open Darts", "Open"], entry.Read(SourceAccess.OnlyOpen).Forms.All);
    }

    [Fact]
    public void AClosedBookShowsNoForms() =>
        Assert.Empty(Entry(forms: Forms(["Book Darts"], ["Book"])).Read(SourceAccess.OnlyOpen).Forms.All);

    [Fact]
    public void AVariantShowsOnlyItsOwnForms()
    {
        var bookForms = Forms(["Book Darts"], ["Book"]);
        var without = Entry(variants: [SrdVariant], forms: bookForms);
        var with = Entry(variants: [SrdVariant with { Forms = Forms(["Open Darts"], []) }], forms: bookForms);

        Assert.Empty(without.Read(SourceAccess.OnlyOpen).Forms.All);
        Assert.Equal(["Open Darts"], with.Read(SourceAccess.OnlyOpen).Forms.All);
        Assert.Equal(["Book Darts", "Book"], with.Read(WithBook).Forms.All);
    }

    [Theory]
    [InlineData("de", new[] { "Glutpfeile" })]
    [InlineData("de-CH", new[] { "Glutpfeile" })]
    [InlineData("en", new string[0])]
    public void FormsHaveNoFallbackToAnotherLanguage(string locale, string[] forms) =>
        Assert.Equal(forms, Forms(["Glutpfeile"], [], "de").WordFormsIn(locale));
}
