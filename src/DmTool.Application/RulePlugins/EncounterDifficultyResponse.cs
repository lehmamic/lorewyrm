namespace DmTool.Application.RulePlugins;

public sealed record EncounterDifficultyResponse(
    string Rating, int Value, IReadOnlyList<DifficultyThresholdResponse> Thresholds);
