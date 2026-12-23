using System.Collections.Concurrent;
using System.Text.Json;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

internal static class EntryViewDefinitions
{
    private static readonly ConcurrentDictionary<string, IReadOnlyDictionary<string, string>> Parsed = new(StringComparer.Ordinal);

    public static IReadOnlyDictionary<string, string> Of(RulePlugin plugin) =>
        Parsed.GetOrAdd(plugin.ContentHash, _ => Parse(plugin.Pack));

    private static Dictionary<string, string> Parse(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return document.RootElement.TryGetProperty("entryViews", out var views)
            ? views.EnumerateObject().ToDictionary(view => view.Name, view => view.Value.GetRawText(), StringComparer.Ordinal)
            : [];
    }
}
