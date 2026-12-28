using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumType")]
public sealed record CompendiumTypeModel(
    string Type,
    int Count,
    [property: GraphQLDescription(
        "What the rule plugin calls the type (JSON, EntryTypeDefinition of the plugin API). Null when the plugin does not name it.")]
    string? TypeDefinition)
{
    public static CompendiumTypeModel From(CompendiumTypeResponse type) => new(type.Type, type.Count, type.TypeDefinition);
}
