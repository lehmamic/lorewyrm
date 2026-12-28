using DmTool.Application.Articles;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcStatblockChoice")]
[GraphQLDescription("What was picked for one choice of a compendium stat block.")]
public sealed record NpcStatblockChoiceModel(
    [property: GraphQLDescription("The id of the choice, as the rule plugin offers it.")] string Choice,
    [property: GraphQLDescription("The ids of the picked options.")] IReadOnlyList<string> Options)
{
    public static NpcStatblockChoiceModel From(NpcStatblockChoiceResponse choice) => new(choice.Choice, choice.Options);
}
