using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumFacetValue")]
public sealed record CompendiumFacetValueModel(string Value, string Label, int Count)
{
    public static CompendiumFacetValueModel From(CompendiumFacetValueResponse value) => new(value.Value, value.Label, value.Count);
}
