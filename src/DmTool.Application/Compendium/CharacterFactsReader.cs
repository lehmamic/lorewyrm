using System.Text.Json;
using DmTool.Domain.Compendium.Prerequisites;

namespace DmTool.Application.Compendium;

internal static class CharacterFactsReader
{
    private const string LevelKey = "level";

    public static CharacterFacts Read(JsonElement character)
    {
        var values = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var value in character.GetProperty("values").EnumerateObject())
        {
            values[value.Name] = value.Value.GetInt32();
        }

        if (character.TryGetProperty(LevelKey, out var level))
        {
            values.TryAdd(LevelKey, level.GetInt32());
        }

        var entries = new HashSet<string>(StringComparer.Ordinal);
        Collect(character.GetProperty("entries"), entries);
        if (character.TryGetProperty("additions", out var additions))
        {
            Collect(additions, entries);
        }

        return new CharacterFacts(values, entries);
    }

    private static void Collect(JsonElement list, HashSet<string> entries)
    {
        foreach (var entry in list.EnumerateArray())
        {
            entries.Add(entry.GetProperty("id").GetString()!);
            if (entry.TryGetProperty("children", out var children))
            {
                Collect(children, entries);
            }
        }
    }
}
