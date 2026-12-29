using DmTool.Domain.Compendium;
using DmTool.Testing;
using NodaTime;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class EntryContradictionTests
{
    private const string Dart = "dnd-2024:spell:ember-dart";
    private const string Almanac = "almanac";
    private static readonly ContentPackId AlmanacPack = ContentPackId.From(Almanac);

    [Fact]
    public void TheFirstTierWinsAndInsideATierTheOrderOfTheViews()
    {
        var entry = Layered(Dart, Layer(data: "1"), AlmanacLayer("2"));

        Assert.Equal(Book, entry.Read(Tiers([Almanac, Book])).TextSource);
        Assert.Equal(Almanac, entry.Read(Tiers([Almanac], [Book])).TextSource);
        Assert.Equal(Book, entry.Read(Tiers([Book], [Almanac])).TextSource);
        Assert.Equal(Srd, entry.WithLayer(SrdLayer()).Read(SourceAccess.OnlyOpen).TextSource);
        Assert.Equal(Book, entry.WithLayer(SrdLayer()).Read(Tiers(["other"], [Book])).TextSource);
    }

    [Fact]
    public void APreferredBookComesFirstOnlyWhenItIsOpen()
    {
        var entry = Layered(Dart, Layer(data: "1"), AlmanacLayer("2"));

        Assert.Equal(Almanac, entry.Read(Tiers([Book], [Almanac]).Preferring(Almanac)).TextSource);
        Assert.Equal(Book, entry.Read(Tiers([Book]).Preferring(Almanac)).TextSource);
        Assert.Equal(Book, entry.Read(Tiers([Book]).Preferring(null)).TextSource);
    }

    [Fact]
    public void NamesTheWinnerAndEveryOtherOpenBook()
    {
        var entry = Layered(
            Dart, Layer(data: "1"), AlmanacLayer("2"), Layer("third", [new EntrySource("third", SourceKind.Book, 1)], data: "3"));

        Assert.Equal([(Almanac, Book), (Almanac, "third")], Pairs(entry.FindContradictions(Tiers([Almanac], [Book], ["third"]), HashOf)));
        Assert.Equal([(Book, "third")], Pairs(entry.FindContradictions(Tiers([Book], ["third"]), HashOf)));
        Assert.Empty(entry.FindContradictions(Tiers([Book]), HashOf));
    }

    [Fact]
    public void SrdRemovedLayersAndTheSameBookAreNoContradiction()
    {
        var access = Tiers([Book], [Almanac]);

        Assert.Empty(Layered(Dart, SrdLayer(data: "9"), Layer(data: "1")).FindContradictions(access, HashOf));
        Assert.Empty(Layered(Dart, Layer(data: "1"), AlmanacLayer("2") with { RemovedAt = WorldFactory.CreatedAt }).FindContradictions(access, HashOf));
        Assert.Empty(Layered(Dart, Layer(data: "1"), Layer("second-pack", data: "2")).FindContradictions(access, HashOf));
        Assert.Empty(Entry(sources: [new EntrySource(Book, SourceKind.Book, 1), new EntrySource(Almanac, SourceKind.Book, 2)])
            .FindContradictions(access, HashOf));
    }

    [Fact]
    public void OfOnePackEveryPairNamesTheWinnerFirst()
    {
        var entry = Layered(
            Dart, Layer(data: "1"), AlmanacLayer("2"), Layer("third", [new EntrySource("third", SourceKind.Book, 1)], data: "3"));

        Assert.Equal(
            [(Book, Almanac), (Almanac, "third")],
            Pairs(entry.FindContradictionsOf(AlmanacPack, Tiers([Book], [Almanac], ["third"]), HashOf)));
        Assert.Empty(entry.FindContradictionsOf(ContentPackId.From("unknown"), Tiers([Book], [Almanac]), HashOf));
    }

    [Fact]
    public void AnEntryIsShownDifferentlyWhenAnotherLayerWinsAndTheUsedOneIsStillOpen()
    {
        var entry = Layered(Dart, Layer(data: "1"), AlmanacLayer("2"));

        Assert.True(entry.IsShownDifferently(new UsedEntry(AlmanacPack), Tiers([Book], [Almanac])));
        Assert.False(entry.IsShownDifferently(new UsedEntry(AlmanacPack), Tiers([Almanac], [Book])));
        Assert.False(entry.IsShownDifferently(new UsedEntry(AlmanacPack), Tiers([Book])));
        Assert.False(Layered(Dart, Layer(), AlmanacLayer("2") with { RemovedAt = WorldFactory.CreatedAt })
            .IsShownDifferently(new UsedEntry(AlmanacPack), Tiers([Book], [Almanac])));
    }

    private static string HashOf(EntryView view) => view.Rules.Data!;

    private static IEnumerable<(string Shown, string Replaced)> Pairs(IEnumerable<EntryContradiction> found) =>
        found.Select(pair => (pair.Shown.Source, pair.Replaced.Source));

    private static EntryLayer AlmanacLayer(string data) =>
        Layer(
            Almanac,
            [new EntrySource(Almanac, SourceKind.Book, 1)],
            data: data,
            firstImportedAt: WorldFactory.CreatedAt + Duration.FromDays(1));

    private static SourceAccess Tiers(params string[][] tiers) =>
        new([.. tiers.Select(IReadOnlySet<BookId> (tier) => tier.Select(book => BookId.From($"dnd-2024:{book}")).ToHashSet())]);
}
