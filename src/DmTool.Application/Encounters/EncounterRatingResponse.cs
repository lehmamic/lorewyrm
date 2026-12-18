using DmTool.Application.RulePlugins;

namespace DmTool.Application.Encounters;

public sealed record EncounterRatingResponse(
    Guid EncounterId,
    EncounterDifficultyResponse? Difficulty,
    EncounterRatingIssue? Issue,
    IReadOnlyList<string> Opponents);
