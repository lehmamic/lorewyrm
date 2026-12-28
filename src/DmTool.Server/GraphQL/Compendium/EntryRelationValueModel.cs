using HotChocolate.CostAnalysis.Types;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("EntryRelationValue")]
[Cost(0)]
public sealed record EntryRelationValueModel(string Label, string? EntryId);
