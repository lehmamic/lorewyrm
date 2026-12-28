using DmTool.Application.Compendium.Queries.GetEntryRelations;
using HotChocolate.CostAnalysis.Types;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("EntryRelation")]
[Cost(0)]
public sealed record EntryRelationModel(
    [property: GraphQLDescription("Unique among the relations of the entry.")] string Key,
    [property: GraphQLDescription("The key of the facet of the entry that this shows. Null when other entries name this one.")] string? Facet,
    string Label,
    IReadOnlyList<EntryRelationValueModel> Values,
    int TotalCount,
    [property: GraphQLDescription("How to list the entries when there are too many to name them in values. Else null.")] EntryRelationListModel? List)
{
    public static EntryRelationModel From(EntryRelationResponse relation) =>
        new(
            relation.Key,
            relation.Facet,
            relation.Label,
            [.. relation.Values.Select(value => new EntryRelationValueModel(value.Label, value.EntryId))],
            relation.TotalCount,
            relation.List is { } list ? new EntryRelationListModel(list.Type, list.Facet, list.Value) : null);
}
