using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

// An entry to compare with: its descriptions only say which languages they have, so it must not be saved or shown.
public sealed class EntryOutline(CompendiumEntry entry)
{
    public const string TextPlaceholder = "…";

    public CompendiumEntryId Id => entry.Id;

    public bool IsRemoved => entry.IsRemoved;

    public EntryView? SrdOfPlugin => entry.SrdOfPlugin;

    public EntryOutline WithLayer(EntryLayer layer) => new(entry.WithLayer(layer));

    public EntryComposition? CompositionOf(ContentPackId packId) => entry.CompositionOf(packId);

    public IReadOnlyList<EntryContradiction> FindContradictionsOf(ContentPackId packId, SourceAccess access) =>
        entry.FindContradictionsOf(packId, access, EntryRulesHash.Of);
}
