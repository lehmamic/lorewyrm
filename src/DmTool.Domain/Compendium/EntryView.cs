namespace DmTool.Domain.Compendium;

public sealed record EntryView(EntryLayer Layer, string Source, SourceKind Kind, LocalizedText Name, LocalizedText? Description, LocalizedText? Summary, EntryForms Forms)
{
    public IReadOnlyList<string> Tags { get; internal init; } = Layer.Tags;

    public EntryRules Rules { get; internal init; } = Layer.Rules;

    public IReadOnlyList<EntryFacet> Facets { get; internal init; } = Layer.Facets;

    public EntryCompletion? Completion { get; internal init; }
}
