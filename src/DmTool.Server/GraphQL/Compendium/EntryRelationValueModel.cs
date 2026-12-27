namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("EntryRelationValue")]
public sealed record EntryRelationValueModel(string Label, string? EntryId);
