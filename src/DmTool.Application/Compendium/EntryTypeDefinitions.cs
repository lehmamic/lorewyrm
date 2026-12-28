using System.Collections.Concurrent;
using System.Text.Json;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

internal sealed class EntryTypeDefinitions
{
    private static readonly EntryTypeDefinitions None = new([]);

    private static readonly ConcurrentDictionary<string, EntryTypeDefinitions> Parsed = new(StringComparer.Ordinal);

    private readonly Dictionary<string, (int Position, string Json)> _types;

    private EntryTypeDefinitions(Dictionary<string, (int Position, string Json)> types) => _types = types;

    public static EntryTypeDefinitions Of(RulePlugin? plugin) =>
        plugin is null ? None : Parsed.GetOrAdd(plugin.ContentHash, _ => Parse(plugin.Pack));

    public IReadOnlyDictionary<string, string> ByType =>
        _types.ToDictionary(type => type.Key, type => type.Value.Json, StringComparer.Ordinal);

    public IReadOnlyList<CompendiumTypeResponse> Describe(IEnumerable<KeyValuePair<string, EntryCount>> counts) =>
    [
        .. counts
            .OrderBy(count => _types.TryGetValue(count.Key, out var type) ? type.Position : int.MaxValue)
            .ThenBy(count => count.Key, StringComparer.Ordinal)
            .Select(count => new CompendiumTypeResponse(
                count.Key, count.Value.All, count.Value.Listed, _types.TryGetValue(count.Key, out var type) ? type.Json : null)),
    ];

    private static EntryTypeDefinitions Parse(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return document.RootElement.TryGetProperty("entryTypes", out var types)
            ? new EntryTypeDefinitions(types.EnumerateArray()
                .Select((type, position) => (Name: type.GetProperty("type").GetString()!, Value: (position, type.GetRawText())))
                .ToDictionary(type => type.Name, type => type.Value, StringComparer.Ordinal))
            : None;
    }
}
