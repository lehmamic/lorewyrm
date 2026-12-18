namespace DmTool.Server.GraphQL.Compendium;

public sealed record CompendiumFacetInput(string Key, IReadOnlyList<string> Values);
