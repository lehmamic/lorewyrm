using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Application.RulePlugins;

public sealed class PluginPackEntrySource : IRuleEntrySource
{
    private readonly Dictionary<string, JsonElement> _entries;

    private PluginPackEntrySource(Dictionary<string, JsonElement> entries) => _entries = entries;

    public static PluginPackEntrySource Parse(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        var entries = new Dictionary<string, JsonElement>(StringComparer.Ordinal);

        if (document.RootElement.TryGetProperty("entries", out var list) && list.ValueKind == JsonValueKind.Array)
        {
            foreach (var entry in list.EnumerateArray())
            {
                if (entry.TryGetProperty("id", out var id) && id.GetString() is { } key)
                {
                    entries[key] = entry.Clone();
                }
            }
        }

        return new PluginPackEntrySource(entries);
    }

    public IReadOnlyCollection<string> Ids => _entries.Keys;

    public JsonElement? Find(string id) => _entries.TryGetValue(id, out var entry) ? entry : null;
}
