using DmTool.Application.RulePlugins;

namespace DmTool.Server.GraphQL.RulePlugins;

[GraphQLName("RollCircumstance")]
[GraphQLDescription("Why a roll is not made as usual, in the words of the rule plugin.")]
public sealed record RollCircumstanceModel(
    [property: GraphQLDescription("favorable, unfavorable or impossible.")] string Tone,
    string Label,
    [property: GraphQLDescription("The short form of the label.")] string Short,
    string Reason)
{
    public static RollCircumstanceModel From(RollCircumstanceResponse circumstance) =>
        new(circumstance.Tone, circumstance.Label, circumstance.Short, circumstance.Reason);
}
