using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumFilters")]
public sealed record CompendiumFiltersModel(
    IReadOnlyList<CompendiumTypeModel> Types, IReadOnlyList<CompendiumFacetModel> Facets)
{
    public static CompendiumFiltersModel From(CompendiumFiltersResponse filters) =>
        new([.. filters.Types.Select(CompendiumTypeModel.From)], [.. filters.Facets.Select(CompendiumFacetModel.From)]);
}
