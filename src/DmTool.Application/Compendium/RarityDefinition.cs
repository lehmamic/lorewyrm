using System.Collections.Concurrent;
using System.Text.Json;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

internal sealed class RarityDefinition(string key, IReadOnlyDictionary<string, RarityLevel> values)
{
    private static readonly ConcurrentDictionary<string, RarityDefinition?> Parsed = new(StringComparer.Ordinal);

    public static RarityDefinition? Of(RulePlugin plugin) =>
        Parsed.GetOrAdd(plugin.ContentHash, _ => Parse(plugin.Pack));

    public static RarityDefinition? Parse(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return document.RootElement.TryGetProperty("rarity", out var rarity)
            ? new RarityDefinition(
                rarity.GetProperty("key").GetString()!,
                rarity.GetProperty("values").EnumerateObject().ToDictionary(
                    value => value.Name,
                    value => new RarityLevel(
                        value.Value.GetProperty("level").GetInt32(),
                        new LocalizedText(value.Value.GetProperty("name").Deserialize<Dictionary<string, string>>()!)),
                    StringComparer.Ordinal))
            : null;
    }

    public RarityLevel? Find(string? data)
    {
        if (data is null)
        {
            return null;
        }

        using var document = JsonDocument.Parse(data);
        return document.RootElement.ValueKind == JsonValueKind.Object && document.RootElement.TryGetProperty(key, out var value)
            ? Candidates(value)
                .Where(candidate => candidate.ValueKind == JsonValueKind.String)
                .Select(candidate => values.GetValueOrDefault(candidate.GetString()!))
                .OfType<RarityLevel>()
                .MinBy(rarity => rarity.Level)
            : null;
    }

    private static IEnumerable<JsonElement> Candidates(JsonElement value) =>
        value.ValueKind == JsonValueKind.Array ? value.EnumerateArray() : [value];
}
