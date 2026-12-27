namespace DmTool.Domain.Compendium;

public sealed record EntryVariant(string Source, SourceKind Kind, LocalizedText? Name, LocalizedText Description, LocalizedText? Summary = null)
{
    public EntryForms Forms { get; init; } = EntryForms.None;
}
