using DmTool.Domain.Compendium;

namespace DmTool.Application.RulePlugins;

internal sealed record OpponentEntries(
    IReadOnlyDictionary<CompendiumEntryId, EntryReading> Usable,
    IReadOnlyList<CompendiumEntryId> Unknown,
    IReadOnlyList<CompendiumEntryId> Foreign,
    IReadOnlyList<CompendiumEntryId> Locked);
