namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("EntryRelationList")]
[GraphQLDescription("The type, facet and facet value to filter compendiumEntries by.")]
public sealed record EntryRelationListModel(string Type, string Facet, string Value);
