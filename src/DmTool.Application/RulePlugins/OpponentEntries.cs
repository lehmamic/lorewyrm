using DmTool.Domain.Compendium;

namespace DmTool.Application.RulePlugins;

internal sealed record OpponentEntries(
    IReadOnlyDictionary<CompendiumEntryId, CompendiumEntry> Usable,
    IReadOnlyList<CompendiumEntryId> Unknown,
    IReadOnlyList<CompendiumEntryId> Foreign,
    IReadOnlyList<CompendiumEntryId> Locked);
