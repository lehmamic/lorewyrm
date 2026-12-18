using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("EntryFacet")]
public sealed record EntryFacetModel(string Key, string Label, IReadOnlyList<string> Values)
{
    public static EntryFacetModel From(EntryFacetResponse facet) => new(facet.Key, facet.Label, facet.Values);
}
