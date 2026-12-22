using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using NodaTime;

namespace DmTool.Testing;

public static class CompendiumEntryFactory
{
    public const string Book = "sample-book";
    public const string Srd = "sample-srd";

    public static LocalizedText Text(string en, string? de = null) =>
        new(de is null
            ? new Dictionary<string, string> { ["en"] = en }
            : new Dictionary<string, string> { ["en"] = en, ["de"] = de });

    public static CompendiumEntry Entry(
        string id = "dnd-2024:spell:ember-dart",
        string pack = "dnd-2024-sample",
        IReadOnlyList<EntrySource>? sources = null,
        IReadOnlyList<EntryVariant>? variants = null,
        LocalizedText? name = null,
        LocalizedText? description = null,
        IReadOnlyList<string>? tags = null,
        EntryImage? image = null,
        string? prerequisites = null,
        string hash = "hash",
        Instant? removedAt = null,
        IReadOnlyList<EntryFacet>? facets = null,
        IReadOnlyList<string>? untranslated = null,
        string data = """{"level":0}""") =>
        new(
            CompendiumEntryId.From(id),
            ContentPackId.From(pack),
            name ?? Text("Ember Dart", "Glutpfeil"),
            description ?? Text("Book text.", "Buchtext."),
            "en",
            tags ?? [],
            sources ?? [new EntrySource(Book, SourceKind.Book, 12)],
            variants ?? [],
            image,
            untranslated ?? [],
            new EntryRules(data, null, null, null, null, prerequisites, null, null),
            CompendiumEntry.CurrentSchemaVersion,
            hash,
            removedAt,
            facets);

    public static EntryImage Image() => new(ImageId.New(), Text("A toad", "Eine Kröte"), null);
}
