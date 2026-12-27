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

    public static EntryForms Forms(string[] words, string[] list, string language = "en") => new(
        new Dictionary<string, IReadOnlyList<string>> { [language] = words },
        new Dictionary<string, IReadOnlyList<string>> { [language] = list });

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
        string data = """{"level":0}""",
        LocalizedText? summary = null,
        EntryForms? forms = null) =>
        new(
            CompendiumEntryId.From(id),
            [
                Layer(
                    pack,
                    sources,
                    variants,
                    name,
                    description,
                    tags,
                    image,
                    prerequisites,
                    hash,
                    removedAt,
                    facets,
                    untranslated,
                    data,
                    summary: summary,
                    forms: forms),
            ]);

    public static CompendiumEntry Layered(string id, params EntryLayer[] layers) => new(CompendiumEntryId.From(id), layers);

    public static EntryLayer Layer(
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
        string data = """{"level":0}""",
        string? rolls = null,
        PackOrigin origin = PackOrigin.ContentPack,
        Instant? firstImportedAt = null,
        LocalizedText? summary = null,
        EntryForms? forms = null) =>
        new(
            ContentPackId.From(pack),
            origin,
            firstImportedAt ?? WorldFactory.CreatedAt,
            name ?? Text("Ember Dart", "Glutpfeil"),
            description ?? Text("Book text.", "Buchtext."),
            "en",
            tags ?? [],
            sources ?? [new EntrySource(Book, SourceKind.Book, 12)],
            variants ?? [],
            image,
            untranslated ?? [],
            new EntryRules(data, null, null, rolls, null, prerequisites, null, null),
            facets ?? [],
            CompendiumEntry.CurrentSchemaVersion,
            hash,
            removedAt)
        {
            Summary = summary,
            Forms = forms ?? EntryForms.None,
        };

    public static EntryLayer SrdLayer(
        string pack = "dnd-2024-srd",
        LocalizedText? name = null,
        LocalizedText? description = null,
        IReadOnlyList<string>? tags = null,
        EntryImage? image = null,
        string? prerequisites = null,
        Instant? removedAt = null,
        IReadOnlyList<EntryFacet>? facets = null,
        string data = """{"level":0}""",
        string? rolls = null,
        PackOrigin origin = PackOrigin.Plugin,
        Instant? firstImportedAt = null,
        LocalizedText? summary = null,
        EntryForms? forms = null) =>
        Layer(
            pack,
            [new EntrySource(Srd, SourceKind.Srd, null)],
            name: name,
            description: description ?? Text("Open text.", "Offener Text."),
            tags: tags,
            image: image,
            prerequisites: prerequisites,
            removedAt: removedAt,
            facets: facets,
            data: data,
            rolls: rolls,
            origin: origin,
            firstImportedAt: firstImportedAt,
            summary: summary,
            forms: forms);

    public static EntryImage Image() => new(ImageId.New(), Text("A toad", "Eine Kröte"), null);
}
