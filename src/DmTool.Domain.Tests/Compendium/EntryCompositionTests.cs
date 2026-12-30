using System.Text.Json;
using DmTool.Domain.Compendium;
using DmTool.Testing;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class EntryCompositionTests
{
    private const string Dart = "dnd-2024:spell:ember-dart";

    private static readonly ContentPackId BookPack = ContentPackId.From("dnd-2024-sample");

    private static readonly string[] OfThePackAlone =
    [
        nameof(EntryLayer.PackId), nameof(EntryLayer.Origin), nameof(EntryLayer.FirstImportedAt), nameof(EntryLayer.OriginalLanguage),
        nameof(EntryLayer.Sources), nameof(EntryLayer.PrimarySource), nameof(EntryLayer.Variants), nameof(EntryLayer.Untranslated),
        nameof(EntryLayer.Facets), nameof(EntryLayer.SchemaVersion), nameof(EntryLayer.ContentHash), nameof(EntryLayer.RemovedAt),
        nameof(EntryLayer.RetiredAt), nameof(EntryLayer.IsRemoved), nameof(EntryLayer.Replaces), nameof(EntryLayer.IsUnlisted),
        nameof(EntryLayer.Omits),
    ];

    [Fact]
    public void EveryPartOfAnEntryIsComparedOrBelongsToThePackAlone()
    {
        var srd = Srd();
        var received = Layered(Dart, Book(), srd).CompositionOf(BookPack)!.Received
            .Select(part => part.Split('.')[0])
            .ToHashSet(StringComparer.Ordinal);

        var parts = typeof(EntryLayer).GetProperties().Select(property => property.Name)
            .Except([.. OfThePackAlone, nameof(EntryLayer.Rules), nameof(EntryLayer.Forms)])
            .Concat(typeof(EntryForms).GetProperties().Select(property => property.Name)
                .Except([nameof(EntryForms.None), nameof(EntryForms.All)]))
            .Concat(typeof(EntryRules).GetProperties().Select(property => property.Name)
                .Except([nameof(EntryRules.None)]))
            .Select(JsonNamingPolicy.CamelCase.ConvertName);

        Assert.Equal(parts.Order(StringComparer.Ordinal), received.Order(StringComparer.Ordinal));
    }

    [Fact]
    public void APackWithoutTheEntryHasNoComposition()
    {
        var entry = Layered(Dart, Book() with { RemovedAt = WorldFactory.CreatedAt }, Srd());

        Assert.Null(entry.CompositionOf(BookPack));
        Assert.Null(entry.CompositionOf(ContentPackId.From("other")));
    }

    [Fact]
    public void AnotherBookDoesNotChangeTheCompositionOfAPack()
    {
        var alone = Layered(Dart, Book(), Srd()).CompositionOf(BookPack)!;
        var beside = Layered(Dart, Layer(pack: "second", tags: ["own"], sources: [new EntrySource("second", SourceKind.Book, 1)]), Book(), Srd())
            .CompositionOf(BookPack)!;

        Assert.Equal(alone.Received, beside.Received);
        Assert.Equal(alone.Overridden, beside.Overridden);
        Assert.Contains("tags", beside.Received);
    }

    private static EntryLayer Book() =>
        Layer(name: Text("Ember Dart")) with { Description = null, Rules = EntryRules.None };

    private static EntryLayer Srd() =>
        SrdLayer(tags: ["fire"], image: Image(), summary: Text("Short."), forms: Forms(["darts"], ["Darts"])) with
        {
            Rules = new EntryRules("""{"level":1}""", "[1]", "[2]", "[3]", "[4]", "[5]", "[6]", "7", "[8]", "[9]"),
        };
}
