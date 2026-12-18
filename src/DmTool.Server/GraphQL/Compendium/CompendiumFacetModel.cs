using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumFacet")]
public sealed record CompendiumFacetModel(string Key, string Label, IReadOnlyList<CompendiumFacetValueModel> Values)
{
    public static CompendiumFacetModel From(CompendiumFacetResponse facet) =>
        new(facet.Key, facet.Label, [.. facet.Values.Select(CompendiumFacetValueModel.From)]);
}
