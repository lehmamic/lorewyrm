using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumFacet")]
public sealed record CompendiumFacetModel(
    string Key,
    string Label,
    IReadOnlyList<CompendiumFacetValueModel> Values,
    [property: GraphQLDescription("The facet of the first relation of the entry view of the type, which a list shows in a column.")] bool IsMain)
{
    public static CompendiumFacetModel From(CompendiumFacetResponse facet) =>
        new(facet.Key, facet.Label, [.. facet.Values.Select(CompendiumFacetValueModel.From)], facet.IsMain);
}
