using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed record EntryLayer(
    ContentPackId PackId,
    PackOrigin Origin,
    Instant FirstImportedAt,
    LocalizedText Name,
    LocalizedText? Description,
    string OriginalLanguage,
    IReadOnlyList<string> Tags,
    IReadOnlyList<EntrySource> Sources,
    IReadOnlyList<EntryVariant> Variants,
    EntryImage? Image,
    IReadOnlyList<string> Untranslated,
    EntryRules Rules,
    IReadOnlyList<EntryFacet> Facets,
    int SchemaVersion,
    string ContentHash,
    Instant? RemovedAt,
    Instant? RetiredAt = null)
{
    public IReadOnlyList<CompendiumEntryId> Replaces { get; init; } = [];

    public LocalizedText? Summary { get; init; }

    public EntryForms Forms { get; init; } = EntryForms.None;

    public bool IsUnlisted { get; init; }

    public IReadOnlyList<string> Omits { get; init; } = [];

    public bool IsRemoved => RemovedAt is not null || RetiredAt is not null;

    public EntrySource PrimarySource => Sources[0];

    public IEnumerable<string> Books =>
        Sources.Where(source => source.Kind == SourceKind.Book).Select(source => source.Source)
            .Concat(Variants.Where(variant => variant.Kind == SourceKind.Book).Select(variant => variant.Source))
            .Distinct(StringComparer.Ordinal);

    internal IEnumerable<EntryView> Views =>
        Sources.Select(source => (source.Source, source.Kind))
            .Concat(Variants.Select(variant => (variant.Source, variant.Kind)))
            .Distinct()
            .Select(candidate => Variants.FirstOrDefault(variant => variant.Source == candidate.Source) is { } variant
                ? new EntryView(this, candidate.Source, candidate.Kind, variant.Name ?? Name, variant.Description, variant.Summary, variant.Forms)
                : new EntryView(this, candidate.Source, candidate.Kind, Name, Description, Summary, Forms));
}
