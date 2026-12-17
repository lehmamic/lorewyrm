using DmTool.Application.RulePlugins;

namespace DmTool.Server.GraphQL.RulePlugins;

[GraphQLName("DifficultyThreshold")]
public sealed record DifficultyThresholdModel(string Rating, int Value)
{
    public static DifficultyThresholdModel From(DifficultyThresholdResponse threshold) => new(threshold.Rating, threshold.Value);
}
