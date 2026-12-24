using System.Collections.Concurrent;
using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

public sealed class PluginPackEntrySource : IRuleEntrySource
{
    private static readonly ConcurrentDictionary<string, PluginPackEntrySource> Parsed = new(StringComparer.Ordinal);

    private readonly Dictionary<string, JsonElement> _entries;

    private PluginPackEntrySource(Dictionary<string, JsonElement> entries, string? theme) =>
        (_entries, Theme) = (entries, theme);

    public string? Theme { get; }

    public static PluginPackEntrySource Of(RulePlugin plugin) =>
        Parsed.GetOrAdd(plugin.ContentHash, _ => Parse(plugin.Pack));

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

        return new PluginPackEntrySource(
            entries,
            document.RootElement.TryGetProperty("theme", out var theme) ? theme.GetRawText() : null)
        {
            EntryIds = [.. entries.Keys.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From)],
            Claims = [.. entries.SelectMany(ClaimsOf)],
        };
    }

    private static IEnumerable<ReplacementClaim> ClaimsOf(KeyValuePair<string, JsonElement> entry) =>
        CompendiumEntryId.IsValid(entry.Key)
        && entry.Value.TryGetProperty("replaces", out var replaces)
        && replaces.ValueKind == JsonValueKind.Array
            ? replaces.EnumerateArray()
                .Select(replaced => replaced.GetString()!)
                .Where(CompendiumEntryId.IsValid)
                .Select(replaced => new ReplacementClaim(
                    CompendiumEntryId.From(entry.Key), CompendiumEntryId.From(replaced), IsActive: true))
            : [];

    public IReadOnlyCollection<string> Ids => _entries.Keys;

    public IReadOnlyCollection<CompendiumEntryId> EntryIds { get; private init; } = [];

    public IReadOnlyList<ReplacementClaim> Claims { get; private init; } = [];

    public JsonElement? Find(string id) => _entries.TryGetValue(id, out var entry) ? entry : null;
}
