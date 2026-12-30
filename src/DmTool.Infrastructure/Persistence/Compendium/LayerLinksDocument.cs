using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record LayerLinksDocument(
    string PackId, Instant? RemovedAt = null, Instant? RetiredAt = null, List<string>? Replaces = null, string? RollTable = null)
{
    public bool IsRemoved => RemovedAt is not null || RetiredAt is not null;

    public IReadOnlyList<CompendiumEntryId> ReplacedIds => [.. (Replaces ?? []).Select(CompendiumEntryId.From)];
}
