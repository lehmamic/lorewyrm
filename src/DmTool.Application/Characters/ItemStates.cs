using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Characters;

internal static class ItemStates
{
    private const string Entry = "entry";
    private const string States = "states";
    private const string Locks = "stateLocks";

    public static IReadOnlySet<string> On(JsonNode? item) =>
        (item?[States] as JsonObject ?? [])
            .Where(state => state.Value?.GetValueKind() == JsonValueKind.True)
            .Select(state => state.Key)
            .ToHashSet(StringComparer.Ordinal);

    // Only switching on is checked, so that a lock or a lost place never removes anything
    public static void EnsureAllowed(
        JsonObject? known, JsonObject? inventory, RulePlugin? plugin, CharacterCalculation? calculation)
    {
        var before = Count(known);
        var after = Count(inventory);
        var switched = after.Where(item => item.Value > before.GetValueOrDefault(item.Key)).Select(item => item.Key).ToArray();
        if (switched.Length == 0)
        {
            return;
        }

        // A calculation without content packs failed or is outdated
        if (plugin is null || calculation is not { ContentPacks: not null })
        {
            throw new InvalidInputException(
                "A state of an item cannot be switched on while the values of this character cannot be calculated.");
        }

        using var pack = JsonDocument.Parse(plugin.Pack);
        var stats = JsonNode.Parse(calculation.Stats)!;
        foreach (var group in switched.GroupBy(item => item.State, item => item.Entry, StringComparer.Ordinal))
        {
            var state = group.Key;
            var declared = Declaration(pack.RootElement, state)
                           ?? throw new InvalidInputException($"The character sheet has no item state '{state}'.");
            foreach (var entry in group)
            {
                var items = inventory!.Where(item => EntryOf(item.Value) == entry && On(item.Value).Contains(state)).ToArray();
                foreach (var (id, _) in items)
                {
                    EnsureOpen(stats, id, state);
                }

                if (items.Length > 1 && declared.TryGetProperty("single", out var single))
                {
                    throw Refusal(single);
                }
            }

            if (declared.TryGetProperty("limit", out var limit)
                && inventory!.Count(item => On(item.Value).Contains(state) && Offers(stats, item.Key, state)) > Places(stats, limit))
            {
                throw Refusal(limit.GetProperty("reason"));
            }
        }
    }

    private static bool Offers(JsonNode stats, string id, string state) =>
        stats[CharacterPlay.Inventory]?[id]?[States]?[state] is not null;

    private static void EnsureOpen(JsonNode stats, string id, string state)
    {
        if (!Offers(stats, id, state))
        {
            throw new InvalidInputException($"This item does not offer the state '{state}'.");
        }

        if (stats[CharacterPlay.Inventory]?[id]?[Locks]?[state] is { } reason)
        {
            throw new InvalidInputException(reason["en"]!.GetValue<string>());
        }
    }

    // Per entry and not per id, because removing a copy shifts the ids
    private static Dictionary<(string Entry, string State), int> Count(JsonObject? inventory) =>
        (inventory ?? [])
            .SelectMany(item => EntryOf(item.Value) is { } entry
                ? On(item.Value).Select(state => (Entry: entry, State: state))
                : [])
            .GroupBy(item => item)
            .ToDictionary(group => group.Key, group => group.Count());

    private static string? EntryOf(JsonNode? item) => item?[Entry]?.GetValue<string>();

    private static int Places(JsonNode stats, JsonElement limit) =>
        stats["resources"]?[limit.GetProperty("resource").GetString()!]?["max"]?.GetValue<int>() ?? 0;

    private static JsonElement? Declaration(JsonElement pack, string state)
    {
        if (!pack.TryGetProperty("sheet", out var sheet) || !sheet.TryGetProperty("sections", out var sections))
        {
            return null;
        }

        return sections.EnumerateArray()
            .SelectMany(section => section.GetProperty("fields").EnumerateArray())
            .Where(field => field.TryGetProperty("itemState", out var declared) && declared.GetProperty("id").GetString() == state)
            .Select(field => (JsonElement?)field.GetProperty("itemState"))
            .FirstOrDefault();
    }

    private static InvalidInputException Refusal(JsonElement text) => new(text.GetProperty("en").GetString()!);
}
