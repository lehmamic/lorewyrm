using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Application.Compendium;

public sealed record LayerVersion(
    ContentPackId PackId,
    PackOrigin Origin,
    Instant FirstImportedAt,
    string ContentHash,
    IReadOnlyList<EntryFacet> Facets,
    IReadOnlyList<string> Books,
    Instant? RemovedAt,
    Instant? RetiredAt)
{
    public bool IsRemoved => RemovedAt is not null || RetiredAt is not null;

    public bool IsOf(EntryLayer layer) =>
        PackId == layer.PackId
        && Origin == layer.Origin
        && FirstImportedAt == layer.FirstImportedAt
        && ContentHash == layer.ContentHash
        && RemovedAt == layer.RemovedAt
        && RetiredAt == layer.RetiredAt
        && Facets.SequenceEqual(layer.Facets);

    public static LayerVersion Of(EntryLayer layer) =>
        new(
            layer.PackId,
            layer.Origin,
            layer.FirstImportedAt,
            layer.ContentHash,
            layer.Facets,
            [
                .. layer.Sources.Where(source => source.Kind == SourceKind.Book).Select(source => source.Source)
                    .Concat(layer.Variants.Where(variant => variant.Kind == SourceKind.Book).Select(variant => variant.Source))
                    .Distinct(StringComparer.Ordinal),
            ],
            layer.RemovedAt,
            layer.RetiredAt);
}
