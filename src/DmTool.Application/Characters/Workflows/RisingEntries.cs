using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

// Twin of risingEntries of the plugin API
internal sealed class RisingEntries
{
    private readonly EntryLevels _levels;
    private readonly IReadOnlyList<string> _picks;
    private readonly string? _first;
    private readonly int _withoutPick;

    private RisingEntries(EntryLevels levels, IReadOnlyList<string> picks, string? first, int withoutPick)
    {
        _levels = levels;
        _picks = picks;
        _first = first;
        _withoutPick = withoutPick;
    }

    public static async Task<RisingEntries> OfAsync(
        JsonElement character, int level, Func<string, Task<JsonElement?>> find, EntryLevels levels)
    {
        async Task<string?> FirstOfAsync(IEnumerable<string> ids)
        {
            foreach (var id in ids)
            {
                var entry = await find(id);
                if (levels.Matches(id, entry))
                {
                    return CurrentIdOf(id, entry);
                }
            }

            return null;
        }

        var picks = new List<string>();
        var chosen = new List<string>();
        foreach (var choice in character.GetProperty("choices").EnumerateObject())
        {
            var picked = PluginTexts.Strings(choice.Value, "entries");
            if (levels.IsPick(choice.Name))
            {
                foreach (var id in picked.Take(1))
                {
                    picks.Add(CurrentIdOf(id, await find(id)));
                }
            }
            else if (!choice.Name.Contains(':', StringComparison.Ordinal))
            {
                chosen.AddRange(picked);
            }
        }

        var owned = await FirstOfAsync(CharacterTrace.OwnedIn(character, "entries").Select(entry => entry.Id));
        // A level-up appends its pick to the owned entries, a class chosen in the creation is older
        var first = owned is not null && !picks.Contains(owned, StringComparer.Ordinal)
            ? owned
            : await FirstOfAsync(chosen)
              ?? owned
              ?? await FirstOfAsync(
                  CharacterTrace.OwnedIn(character, CharacterAdditions.Property).Select(entry => entry.Id));

        return new RisingEntries(levels, picks, first, Math.Max(0, level - picks.Count));
    }

    public RisingEntry? Find(string id, JsonElement? entry)
    {
        var current = CurrentIdOf(id, entry);
        var picked = _picks.Count(pick => pick == current);
        if (picked == 0 && !_levels.Matches(id, entry))
        {
            return null;
        }

        var isFirst = current == _first;
        return new RisingEntry(picked + (isFirst ? _withoutPick : 0), isFirst);
    }

    public static string CurrentIdOf(string id, JsonElement? entry) => PluginTexts.String(entry, "id") ?? id;
}
