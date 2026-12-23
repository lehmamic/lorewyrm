using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain.Compendium;

namespace DmTool.Application.RulePlugins;

internal sealed class PackageEntrySource(IEnumerable<CompendiumEntry> compendium, PluginPackEntrySource pack) : IRuleEntrySource
{
    private readonly ILookup<string, CompendiumEntry> _compendium =
        compendium.ToLookup(entry => entry.Id.Value, StringComparer.Ordinal);

    public JsonElement? Find(string id) =>
        _compendium[id].FirstOrDefault() is { } entry
            ? entry.Read(SourceAccess.OnlyOpen).ToRuleEntry()
            : pack.Find(id);
}
