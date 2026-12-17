namespace DmTool.Application.Compendium;

public sealed record CompendiumPageResponse(
    IReadOnlyList<CompendiumEntryResponse> Entries,
    int TotalCount,
    int Offset,
    bool HasNextPage);
