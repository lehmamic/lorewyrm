namespace DmTool.Application.Compendium;

public sealed record PackOverviewResponse(
    string PackId,
    string Version,
    int Entries,
    IReadOnlyList<PackFieldOverviewResponse> Fields,
    IReadOnlyList<LostTagResponse> LostTags,
    IReadOnlyList<OmitWithoutEffectResponse> OmitsWithoutEffect);
