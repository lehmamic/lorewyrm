namespace DmTool.Application.Compendium;

public sealed record CompendiumTypeResponse(string Type, int Count, int ListedCount, string? TypeDefinition);
