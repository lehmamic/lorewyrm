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
    ImportContentPackResponse Response);
