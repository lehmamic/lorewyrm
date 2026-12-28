using NodaTime;

namespace DmTool.Application.Compendium;

internal sealed record RemovedSubject(
    string? EntryId,
    string? PackId,
    string Name,
    IReadOnlyList<string> PackIds,
    Instant RemovedAt,
    IReadOnlyDictionary<string, string> EntryNames);
