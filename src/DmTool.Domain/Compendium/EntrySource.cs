namespace DmTool.Domain.Compendium;

public sealed record EntrySource(string Source, SourceKind Kind, int? Page);
