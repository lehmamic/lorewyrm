using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.RulePlugins;

internal sealed record LoadedRuleEntries(
    IReadOnlyDictionary<string, (JsonElement Entry, CompendiumEntryId Id, UsedEntry Used)> Open,
    IReadOnlyDictionary<string, EntryReading> Locked);
