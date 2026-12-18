using System.Text.Json;

namespace DmTool.Application.Characters;

internal static class CharacterEntryReferences
{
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
