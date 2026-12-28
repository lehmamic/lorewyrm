using DmTool.Application.Articles;
using DmTool.Server.GraphQL.Sessions;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcVitals")]
[GraphQLDescription("Hit points and conditions of an NPC without a character sheet. A fight shows the same values.")]
public sealed record NpcVitalsModel(
    [property: GraphQLDescription("Set by the game master. Null while the stat block says it.")] int? MaximumHitPoints,
    int Damage,
    int TemporaryHitPoints,
    IReadOnlyList<FighterConditionModel> Conditions)
{
    public static NpcVitalsModel From(NpcVitalsResponse vitals) =>
        new(
            vitals.MaximumHitPoints,
            vitals.Damage,
            vitals.TemporaryHitPoints,
            [.. vitals.Conditions.Select(condition => new FighterConditionModel(condition.EntryId, condition.Level))]);
}
