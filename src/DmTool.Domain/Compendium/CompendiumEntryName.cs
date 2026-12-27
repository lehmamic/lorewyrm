namespace DmTool.Domain.Compendium;

public sealed record CompendiumEntryName(CompendiumEntryId Id, LocalizedText Name, string OriginalLanguage)
{
    public EntryForms Forms { get; init; } = EntryForms.None;
}
