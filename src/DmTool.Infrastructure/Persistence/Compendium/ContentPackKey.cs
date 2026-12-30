using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

// All of a pack that can change without another content hash.
internal sealed record ContentPackKey(
    string Id,
    string ContentHash,
    PackOrigin? Origin,
    Instant ImportedAt,
    Instant? FirstImportedAt,
    PackRetirementDocument? Retirement,
    Instant? ReleasedByPluginAt)
{
    public static ContentPackKey Of(ContentPackDocument pack) =>
        new(
            pack.Id, pack.ContentHash, pack.Origin, pack.ImportedAt, pack.FirstImportedAt, pack.Retirement, pack.ReleasedByPluginAt);
}
