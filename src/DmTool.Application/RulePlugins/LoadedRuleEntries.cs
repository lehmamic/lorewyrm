using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.RulePlugins;

internal sealed record LoadedRuleEntries(
    IReadOnlyDictionary<string, (JsonElement Entry, CompendiumEntryId Id, ContentPackId Pack)> Open,
    IReadOnlyDictionary<string, EntryReading> Locked);
