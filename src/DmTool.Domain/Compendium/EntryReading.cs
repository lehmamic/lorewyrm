using DmTool.Domain.RuleSystems;

namespace DmTool.Domain.Compendium;

public sealed record EntryReading(
    CompendiumEntryId Id,
    ContentPackId PackId,
    string? TextSource,
    LocalizedText Name,
    LocalizedText? Description,
    string OriginalLanguage,
    IReadOnlyList<EntrySource> Sources,
    IReadOnlyList<string> Tags,
    EntryRules Rules,
    IReadOnlyList<EntryFacet> Facets,
    EntryImage? Image,
    int SchemaVersion)
{
    public LocalizedText? Summary { get; init; }

    public EntryForms Forms { get; init; } = EntryForms.None;

    public EntryCompletion? Completion { get; init; }

    public RuleSystemId SystemId => Id.SystemId;

    public string Type => Id.Type;

    public bool Restricted => TextSource is null;

    public string NameIn(string locale) => Name.Resolve(locale, OriginalLanguage).Text;
}
