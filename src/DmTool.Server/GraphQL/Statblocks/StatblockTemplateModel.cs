using DmTool.Application.Statblocks;

namespace DmTool.Server.GraphQL.Statblocks;

[GraphQLName("StatblockTemplate")]
public sealed record StatblockTemplateModel(
    [property: GraphQLDescription("The name of the source, null for the defaults of the rule system.")]
    string? Name,
    [property: GraphQLDescription("The complete values as JSON by field id.")]
    string Data)
{
    public static StatblockTemplateModel From(StatblockTemplateResponse template) => new(template.Name, template.Data);
}
