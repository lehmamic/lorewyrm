using NodaTime;

namespace DmTool.Application.Compendium;

public sealed record RemovedContentResponse(
    string? EntryId,
    string? PackId,
    IReadOnlyList<string> PackIds,
    string Name,
    Instant RemovedAt,
    ReferenceCountsResponse References,
    bool IsUsed,
    ReferencedEntryResponse? Replacement);
