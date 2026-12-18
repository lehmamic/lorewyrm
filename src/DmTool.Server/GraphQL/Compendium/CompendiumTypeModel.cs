using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumType")]
public sealed record CompendiumTypeModel(string Type, int Count)
{
    public static CompendiumTypeModel From(CompendiumTypeResponse type) => new(type.Type, type.Count);
}
