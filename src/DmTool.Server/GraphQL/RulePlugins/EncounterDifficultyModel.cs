using DmTool.Application.RulePlugins;

namespace DmTool.Server.GraphQL.RulePlugins;

[GraphQLName("EncounterDifficulty")]
public sealed record EncounterDifficultyModel(string Rating, int Value, IReadOnlyList<DifficultyThresholdModel> Thresholds)
{
    public static EncounterDifficultyModel From(EncounterDifficultyResponse difficulty) =>
        new(difficulty.Rating, difficulty.Value, [.. difficulty.Thresholds.Select(DifficultyThresholdModel.From)]);
}
