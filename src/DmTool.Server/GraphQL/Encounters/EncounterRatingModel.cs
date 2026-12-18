using DmTool.Application.Encounters;
using DmTool.Server.GraphQL.RulePlugins;

namespace DmTool.Server.GraphQL.Encounters;

[GraphQLName("EncounterRating")]
[GraphQLDescription("Either the difficulty or the reason why the encounter cannot be rated.")]
public sealed record EncounterRatingModel(
    EncounterDifficultyModel? Difficulty,
    EncounterRatingIssue? Issue,
    [property: GraphQLDescription("The names of the opponents the issue is about.")] IReadOnlyList<string> Opponents)
{
    public static EncounterRatingModel From(EncounterRatingResponse rating) =>
        new(
            rating.Difficulty is { } difficulty ? EncounterDifficultyModel.From(difficulty) : null,
            rating.Issue,
            rating.Opponents);
}
