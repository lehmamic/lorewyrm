using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record LayerVersionDocument(
    string PackId,
    PackOrigin Origin,
    Instant FirstImportedAt,
    string ContentHash,
    List<string> FacetValues,
    List<string> Books,
    Instant? RemovedAt = null,
    Instant? RetiredAt = null)
{
    public LayerVersion ToVersion() =>
        new(
            ContentPackId.From(PackId),
            Origin,
            FirstImportedAt,
            ContentHash,
            [.. FacetValues.Select(CompendiumEntryDocument.ToFacet)],
            Books,
            RemovedAt,
            RetiredAt);
}
