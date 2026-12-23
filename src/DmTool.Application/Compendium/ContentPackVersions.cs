using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class ContentPackVersions
{
    public static async Task<IReadOnlyDictionary<ContentPackId, string>> ListVersionsAsync(
        this IContentPackRepository packs, CancellationToken cancellationToken) =>
        (await packs.ListAsync(cancellationToken)).ToDictionary(pack => pack.Id, pack => pack.Version);
}
