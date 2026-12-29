using DmTool.Domain.Compendium;
using DmTool.Testing;
using NodaTime;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class EntryCompletionTests
{
    private const string Dart = "dnd-2024:spell:ember-dart";
    private const string SecondBook = "second-book";

    private static readonly EntryRules SrdRules = new(
        """{"level":1,"area":{"size":20,"shape":"cone"},"empty":[]}""", """["a"]""", """["b"]""", """["c"]""", """{"1":2}""", """["d"]""", """{"p":1}""", "2", """["e"]""");

    [Fact]
    public void WhatTheBookLacksComesFromTheSrd()
    {
        var srdImage = Image();
        var srd = SrdLayer(tags: ["fire"], image: srdImage, summary: Text("Short."), forms: Forms(["darts"], ["Darts"])) with { Rules = SrdRules };

        var reading = Read(Bare(), srd);

        Assert.Equal(SrdRules with { Data = null }, reading.Rules with { Data = null });
        Assert.Equal("""{"level":1,"area":{"size":20,"shape":"cone"}}""", reading.Rules.Data);
        Assert.Equal(["fire"], reading.Tags);
        Assert.Equal(srdImage, reading.Image);
        Assert.Equal("Short.", reading.Summary!.Texts["en"]);
        Assert.Equal(["darts"], reading.Forms.WordForms["en"]);
        Assert.Equal(["Darts"], reading.Forms.ListForms["en"]);
        Assert.Equal(Book, reading.TextSource);
        Assert.Equal((srd.PackId, Srd), (reading.Completion!.PackId, reading.Completion.Source.Source));
        Assert.Equal(
            [
                "capacity", "choices", "contents", "data.area", "data.level", "description.de", "grants", "image", "listForms", "name.de",
                "params", "prerequisites", "progression", "rolls", "summary.en", "tags", "wordForms",
            ],
            reading.Completion.Parts.Order(StringComparer.Ordinal));
    }

    [Fact]
    public void WhatTheBookHasAppliesAsAWholeEvenWhenItIsLess()
    {
        var ownImage = Image();
        var book = Layer(tags: ["own"], image: ownImage, data: """{"level":0,"area":{"size":5}}""", forms: Forms(["own"], ["Own"]), summary: Text("Own.", "Eigen."))
            with { Rules = new EntryRules("""{"level":0,"area":{"size":5}}""", "[1]", "[2]", "[3]", "[4]", "[5]", "[6]", "7", "[8]") };

        var reading = Read(book, SrdLayer(tags: ["fire", "area"], image: Image(), forms: Forms(["a", "b"], ["c"]), summary: Text("Short.", "Kurz.")) with { Rules = SrdRules });

        Assert.Equal(book.Rules, reading.Rules);
        Assert.Equal(["own"], reading.Tags);
        Assert.Equal(ownImage, reading.Image);
        Assert.Equal(["own"], reading.Forms.WordForms["en"]);
        Assert.Null(reading.Completion);
    }

    [Theory]
    [InlineData("[]")]
    [InlineData("{}")]
    [InlineData(" [ ] ")]
    [InlineData("null")]
    public void AnEmptyPartCountsAsMissing(string empty)
    {
        var book = Bare() with { Rules = new EntryRules($$"""{"area":{{empty}},"level":0}""", empty, null, null, null, null, null, null) };

        var reading = Read(book, SrdLayer() with { Rules = SrdRules });

        Assert.Equal(SrdRules.Choices, reading.Rules.Choices);
        Assert.Equal("""{"level":0,"area":{"size":20,"shape":"cone"}}""", reading.Rules.Data);
    }

    [Theory]
    [InlineData("image")]
    [InlineData("tags")]
    [InlineData("wordForms")]
    [InlineData("listForms")]
    [InlineData("choices")]
    [InlineData("grants")]
    [InlineData("rolls")]
    [InlineData("progression")]
    [InlineData("prerequisites")]
    [InlineData("params")]
    [InlineData("capacity")]
    [InlineData("contents")]
    [InlineData("data.level")]
    [InlineData("name.de")]
    [InlineData("description.de")]
    [InlineData("summary.en")]
    public void AnOmittedPartDoesNotComeFromTheSrd(string part)
    {
        var srd = SrdLayer(tags: ["fire"], image: Image(), summary: Text("Short."), forms: Forms(["darts"], ["Darts"])) with { Rules = SrdRules };
        var all = Read(Bare(), srd).Completion!.Parts;

        var parts = Read(Bare() with { Omits = [part] }, srd).Completion!.Parts;

        Assert.Contains(part, all);
        Assert.Equal(all.Where(other => other != part), parts);
    }

    [Theory]
    [InlineData("data")]
    [InlineData("name")]
    [InlineData("description")]
    [InlineData("summary")]
    public void OmitsCanNameAPartWithAllItsKeys(string part)
    {
        var srd = SrdLayer(summary: Text("Short.")) with { Rules = SrdRules };

        Assert.DoesNotContain(
            Read(Bare() with { Omits = [part] }, srd).Completion!.Parts, other => other.StartsWith(part, StringComparison.Ordinal));
    }

    [Fact]
    public void OmitsTakesNothingAwayFromTheBook()
    {
        var reading = Read(Layer(data: """{"level":3}""") with { Omits = ["data.level", "description"] }, SrdLayer(data: """{"level":1}"""));

        Assert.Equal("""{"level":3}""", reading.Rules.Data);
        Assert.Equal("Buchtext.", reading.Description!.Texts["de"]);
    }

    [Theory]
    [InlineData("de", "Offener Text.", "de")]
    [InlineData("en", "Book text.", "en")]
    [InlineData("fr", "Book text.", "en")]
    public void TheReaderGetsTheBookThenTheSrdThenTheOriginalLanguage(string locale, string text, string language)
    {
        var reading = Read(Layer(description: Text("Book text.")), SrdLayer());

        Assert.Equal(new ResolvedText(text, language), reading.Description!.Resolve(locale, reading.OriginalLanguage));
    }

    [Fact]
    public void AFacetFollowsItsKeyOfTheData()
    {
        var book = Layer(data: """{"level":0}""", facets: [new EntryFacet("level", "0")]);
        var srd = SrdLayer(data: """{"level":1,"xp":50}""", facets: [new EntryFacet("level", "1"), new EntryFacet("xp", "50")]);

        Assert.Equal([new EntryFacet("level", "0"), new EntryFacet("xp", "50")], Read(book, srd).Facets);
        Assert.Equal([new EntryFacet("level", "0")], Read(book with { Omits = ["data.xp"] }, srd).Facets);
    }

    [Fact]
    public void ABookNeverCompletesAnotherBook()
    {
        var other = Layer("other", [new EntrySource(SecondBook, SourceKind.Book, 1)], tags: ["other"], image: Image(), rolls: "[1]");

        var reading = Layered(Dart, Bare(), other, SrdLayer(rolls: "[2]")).Read(new SourceAccess([Tier(Book), Tier(SecondBook)]));

        Assert.Equal("[2]", reading.Rules.Rolls);
        Assert.Empty(reading.Tags);
        Assert.Null(reading.Image);
    }

    [Fact]
    public void ALockedBookIsNoPartOfTheAnswer()
    {
        var entry = Layered(Dart, Layer(tags: ["secret"], image: Image(), rolls: "[1]"), SrdLayer(description: Text("Open text.")));

        var reading = entry.Read(SourceAccess.OnlyOpen);

        Assert.Equal((Srd, "Open text."), (reading.TextSource, reading.Description!.Texts["en"]));
        Assert.False(reading.Description.Has("de"));
        Assert.Empty(reading.Tags);
        Assert.Null(reading.Image);
        Assert.Null(reading.Rules.Rolls);
        Assert.Null(reading.Completion);
    }

    [Fact]
    public void TheImageOfALockedBookInTheOpenPackStaysHidden()
    {
        var srd = SrdLayer(image: Image(), rolls: "[1]") with
        {
            Sources = [new EntrySource(SecondBook, SourceKind.Book, 1), new EntrySource(Srd, SourceKind.Srd, null)],
        };

        var reading = Read(Bare(), srd);

        Assert.Equal("[1]", reading.Rules.Rolls);
        Assert.Null(reading.Image);
    }

    [Theory]
    [InlineData(PackOrigin.ContentPack, false)]
    [InlineData(PackOrigin.Plugin, true)]
    public void OnlyTheLiveSrdOfThePluginCompletes(PackOrigin origin, bool isRemoved)
    {
        var srd = SrdLayer(rolls: "[1]", origin: origin, removedAt: isRemoved ? WorldFactory.CreatedAt : null);

        Assert.Null(Read(Bare(), srd).Completion);
    }

    [Fact]
    public void OnlyTheBookDecidesWhetherItIsUnlisted()
    {
        var entry = Layered(Dart, Bare(), SrdLayer() with { IsUnlisted = true });

        Assert.False(entry.Views[0].Layer.IsUnlisted);
    }

    [Fact]
    public void ACalculationIsOutdatedOnceTheSrdStartsOrStopsToComplete()
    {
        var (book, open) = (Bare(), Open(Book));
        var plain = new UsedEntry(book.PackId);
        var completed = new UsedEntry(book.PackId, SrdLayer().PackId);

        var entry = Layered(Dart, book, SrdLayer());

        Assert.True(entry.IsShownDifferently(plain, open));
        Assert.False(entry.IsShownDifferently(completed, open));
        Assert.True(Layered(Dart, book).IsShownDifferently(completed, open));
        Assert.False(Layered(Dart, book).IsShownDifferently(plain, open));
    }

    private static EntryLayer Bare() =>
        Layer(name: Text("Ember Dart"), description: Text("Book text.")) with { Rules = EntryRules.None };

    private static EntryReading Read(params EntryLayer[] layers) => Layered(Dart, layers).Read(Open(Book));

    private static SourceAccess Open(string book) => new([Tier(book)]);

    private static IReadOnlySet<BookId> Tier(string book) => new HashSet<BookId> { BookId.From($"dnd-2024:{book}") };
}
