using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.RulePlugins;

internal sealed record LoadedRuleEntries(
    IReadOnlyDictionary<string, (JsonElement Entry, ContentPackId Pack)> Open, IReadOnlyList<string> Locked);
