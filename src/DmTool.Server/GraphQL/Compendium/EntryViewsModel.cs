namespace DmTool.Server.GraphQL.Compendium;

public sealed record EntryViewsModel(
    IReadOnlyDictionary<string, string> ByType, string? Theme, IReadOnlyDictionary<string, string> TypeDefinitions);
