using HotChocolate.CostAnalysis.Types;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("EntryRelationList")]
[Cost(0)]
[GraphQLDescription("The type, facet and facet value to filter compendiumEntries by.")]
public sealed record EntryRelationListModel(string Type, string Facet, string Value);
