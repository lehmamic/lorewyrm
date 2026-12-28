namespace DmTool.Application.Compendium;

public sealed record RemovedCompendiumResponse(
    IReadOnlyList<RemovedContentResponse> Entries,
    IReadOnlyList<RemovedContentResponse> Layers,
    IReadOnlyList<RemovedContentResponse> Packs);
