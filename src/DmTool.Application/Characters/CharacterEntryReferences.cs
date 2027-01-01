using System.Text.Json;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

internal static class CharacterEntryReferences
{
    // Everything the character has: picked, granted in the calculation and added later
    public static HashSet<string> OwnedBy(Character character)
    {
        var ids = character.State is { } state
            ? Of(CharacterState.Read(state, character.RuleSystemId))
            : [];
        ids.UnionWith(GrantedIn(character));
        ids.UnionWith(character.Additions.Select(addition => addition.EntryId.Value));
        return ids;
    }

    public static HashSet<string> GrantedIn(Character character)
    {
        if (character.Calculation is not { } calculation)
        {
            return [];
        }

        using var stats = JsonDocument.Parse(calculation.Stats);
        return stats.RootElement.TryGetProperty("entries", out var entries)
            ? entries.EnumerateArray().Select(entry => entry.GetProperty("id").GetString()!).ToHashSet(StringComparer.Ordinal)
            : [];
    }

    public static HashSet<string> Of(JsonElement character)
    {
        var ids = new HashSet<string>(StringComparer.Ordinal);
        AddEntries(character, "entries", ids);

        foreach (var choice in character.GetProperty("choices").EnumerateObject())
        {
            var owner = choice.Name.Split('#')[0];
            if (owner.Contains(':', StringComparison.Ordinal))
            {
                ids.Add(owner);
            }

            if (choice.Value.TryGetProperty("entries", out var picked))
            {
                ids.UnionWith(picked.EnumerateArray().Select(id => id.GetString()!));
            }
        }

        return ids;
    }

    private static void AddEntries(JsonElement parent, string property, HashSet<string> ids)
    {
        if (!parent.TryGetProperty(property, out var entries))
        {
            return;
        }

        foreach (var entry in entries.EnumerateArray())
        {
            ids.Add(entry.GetProperty("id").GetString()!);
            AddEntries(entry, "children", ids);
        }
    }
}
