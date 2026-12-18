using DmTool.Application.Statblocks;

namespace DmTool.Server.GraphQL.Statblocks;

[GraphQLName("StatblockView")]
public sealed record StatblockViewModel(
    [property: GraphQLDescription("The values of the base with the own values on top, as JSON by field id.")]
    string Data,
    string? BaseData,
    string? BaseName,
    [property: GraphQLDescription("False when the base was deleted or its book is locked; data then has only the own values.")]
    bool IsBaseAvailable,
    [property: GraphQLDescription("One line for lists by the rule plugin, such as CR 1/2 · 100 XP.")]
    string? Summary)
{
    public static StatblockViewModel From(StatblockViewResponse view) =>
        new(view.Data, view.BaseData, view.BaseName, view.IsBaseAvailable, view.Summary);
}
