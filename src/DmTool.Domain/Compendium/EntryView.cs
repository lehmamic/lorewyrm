namespace DmTool.Domain.Compendium;

public sealed record EntryView(EntryLayer Layer, string Source, SourceKind Kind, LocalizedText Name, LocalizedText? Description, LocalizedText? Summary, EntryForms Forms);
