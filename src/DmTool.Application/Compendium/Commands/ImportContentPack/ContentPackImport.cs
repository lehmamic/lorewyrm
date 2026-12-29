using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal sealed record ContentPackImport(
    ParsedContentPack Parsed,
    ContentPack? Installed,
    IReadOnlyDictionary<CompendiumEntryId, EntryLayer> Written,
    IReadOnlyDictionary<CompendiumEntryId, EntryLayer> Removed,
    IReadOnlyList<BookSection> WrittenSections,
    IReadOnlyList<BookSectionId> RemovedSections,
    string? Conflict,
    ImportContentPackResponse Response)
{
    public bool IsOfRetiredPack => Installed is { IsRetired: true } && Response.Status == ImportStatus.Unchanged;

    public IEnumerable<ReplacementEntry> ReplacementEntries =>
        Parsed.Entries.Select(entry => new ReplacementEntry(
            entry.Id, $"the content pack {Parsed.Pack.Id}", entry.LayerOf(Parsed.Pack.Id)!.Replaces));

    public CompendiumEntry? LayerOnto(CompendiumEntryId id, CompendiumEntry? entry) =>
        (Written.GetValueOrDefault(id) ?? Removed.GetValueOrDefault(id)) is { } layer
            ? entry?.WithLayer(layer) ?? new CompendiumEntry(id, [layer])
            : entry;
}
