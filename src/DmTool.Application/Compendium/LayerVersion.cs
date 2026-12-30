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
}
