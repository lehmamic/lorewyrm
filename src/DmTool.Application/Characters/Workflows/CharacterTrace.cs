using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

// Twin of traceEntries and openChoices of the plugin API, both run fixtures/trace-cases.json
internal static class CharacterTrace
{
    public const string Owned = "owned";
    public const string Added = "added";

    public static async Task<IReadOnlyList<TracedEntry>> OfAsync(
        JsonElement character,
        Func<string, Task<JsonElement?>> find,
        EntryLevels? levels,
        Func<IReadOnlyCollection<string>, Task>? load = null)
    {
        var contributorOf = await ContributorsAsync(character, find, levels, load);
        var found = new Dictionary<string, TracedEntry>(StringComparer.Ordinal);
        var order = new List<TracedEntry>();
        var pending = new Queue<(string Id, EntryOrigin Source)>(Roots(character));
        var loaded = 0;
        while (pending.TryDequeue(out var next))
        {
            if (load is not null && loaded == 0)
            {
                loaded = pending.Count + 1;
                await load([next.Id, .. pending.Select(queued => queued.Id)]);
            }

            loaded--;
            var (id, source) = next;
            if (found.TryGetValue(id, out var known))
            {
                known.Sources.Add(source);
                continue;
            }

            var entry = await find(id);
            var contributor = contributorOf(id, entry);
            var traced = new TracedEntry(id, entry, contributor.Level, [source], contributor.Choices);
            found[id] = traced;
            order.Add(traced);

            foreach (var (given, from, role) in contributor.Entries(id, character))
            {
                pending.Enqueue((given, new EntryOrigin(from, source.Root, role)));
            }
        }

        return order;
    }

    public static async Task<IReadOnlyList<(string Key, JsonElement Choice)>> OpenChoicesAsync(
        JsonElement character,
        Func<string, Task<JsonElement?>> find,
        EntryLevels? levels,
        Func<IReadOnlyCollection<string>, Task>? load = null)
    {
        string[] owned = [.. OwnedIn(character, "entries").Select(entry => entry.Id).Distinct(StringComparer.Ordinal)];
        var running = levels is null
            ? []
            : PluginTexts.Strings(PluginTexts.Field(character.GetProperty("choices"), levels.RunningKey), "entries");
        if (load is not null)
        {
            await load([.. owned, .. running]);
        }

        var contributorOf = await ContributorsAsync(character, find, levels, load);
        var open = new List<(string, JsonElement)>();
        var known = new HashSet<string>(StringComparer.Ordinal);
        foreach (var id in owned)
        {
            var entry = await find(id);
            known.Add(RisingEntries.CurrentIdOf(id, entry));
            open.AddRange(contributorOf(id, entry).Choices);
        }

        foreach (var id in running)
        {
            var entry = await find(id);
            if (!known.Contains(RisingEntries.CurrentIdOf(id, entry)))
            {
                open.AddRange(contributorOf(id, entry).Choices);
            }
        }

        return open;
    }

    public static IEnumerable<(string Id, string? Role)> OwnedIn(JsonElement owner, string property) =>
        PluginTexts.Items(owner, property).SelectMany(entry =>
            OwnedIn(entry, "children").Prepend((entry.GetProperty("id").GetString()!, PluginTexts.String(entry, "as"))));

    private static async Task<Func<string, JsonElement?, Contributor>> ContributorsAsync(
        JsonElement character,
        Func<string, Task<JsonElement?>> find,
        EntryLevels? levels,
        Func<IReadOnlyCollection<string>, Task>? load)
    {
        var full = PluginTexts.Number(character, "level") ?? 1;
        if (levels is null)
        {
            return (_, entry) => Contributor.Of(entry, character, full);
        }

        string[] wave = [.. Roots(character).Select(root => root.Id)];
        if (load is not null)
        {
            await load(wave);
        }

        var rising = await RisingEntries.OfAsync(character, full, find, levels);
        var reached = new Dictionary<string, Contributor>(StringComparer.Ordinal);
        var pending = new Queue<(string Id, int Level)>(wave.Select(id => (id, full)));
        var loaded = pending.Count;
        while (pending.TryDequeue(out var next))
        {
            if (load is not null && loaded == 0)
            {
                loaded = pending.Count + 1;
                await load([next.Id, .. pending.Select(queued => queued.Id)]);
            }

            loaded--;
            var entry = await find(next.Id);
            var own = rising.Find(next.Id, entry);
            var level = own?.Level ?? next.Level;
            var current = RisingEntries.CurrentIdOf(next.Id, entry);
            // What an entry gives only grows with its level, so the highest one is found once nothing rises any more
            if (reached.TryGetValue(current, out var known) && known.Level >= level)
            {
                continue;
            }

            var contributor = Contributor.Of(GivingOf(entry, own, levels), character, level);
            reached[current] = contributor;
            foreach (var (id, _, _) in contributor.Entries(next.Id, character))
            {
                pending.Enqueue((id, level));
            }
        }

        return (id, entry) => reached[RisingEntries.CurrentIdOf(id, entry)];
    }

    private static JsonElement? GivingOf(JsonElement? entry, RisingEntry? own, EntryLevels levels) =>
        entry is not { } found || own is { Level: 0 } ? null
        : own is { IsFirst: false } ? levels.AsLater(found)
        : found;

    private static IEnumerable<(string Id, EntryOrigin Source)> Roots(JsonElement character)
    {
        foreach (var (id, role) in OwnedIn(character, "entries"))
        {
            yield return (id, new EntryOrigin(Owned, id, role));
        }

        foreach (var (id, role) in OwnedIn(character, CharacterAdditions.Property))
        {
            yield return (id, new EntryOrigin(Added, id, role));
        }

        foreach (var choice in character.GetProperty("choices").EnumerateObject())
        {
            if (!choice.Name.Contains(':', StringComparison.Ordinal))
            {
                foreach (var id in PluginTexts.Strings(choice.Value, "entries"))
                {
                    yield return (id, new EntryOrigin(choice.Name, choice.Name, null));
                }
            }
        }
    }
}
