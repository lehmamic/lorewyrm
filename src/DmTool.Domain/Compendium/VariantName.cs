namespace DmTool.Domain.Compendium;

public sealed record VariantName(string Source, SourceKind Kind, LocalizedText? Name);
