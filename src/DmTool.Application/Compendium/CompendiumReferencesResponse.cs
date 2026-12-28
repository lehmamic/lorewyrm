using NodaTime;

namespace DmTool.Application.Compendium;

public sealed record CompendiumReferencesResponse(
    string Name,
    string? EntryId,
    string? PackId,
    Instant RemovedAt,
    IReadOnlyList<CompendiumReferenceResponse> References);
