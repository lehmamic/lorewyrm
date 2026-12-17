namespace DmTool.Application.Abstractions.Compendium;

public sealed record ContentPackBundle(string Name, string Pack, IReadOnlyDictionary<string, byte[]> Images);
