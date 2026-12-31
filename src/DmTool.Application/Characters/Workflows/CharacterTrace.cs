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
        var seen = new HashSet<(string Id, int Pick)>();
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
            found.TryGetValue(id, out var known);
            known?.Sources.Add(source);
            if (!seen.Add((id, source.Pick)))
            {
                continue;
            }

            var entry = known is null ? await find(id) : known.Entry;
            var contributor = contributorOf(id, entry, source.Pick);
            var choices = contributor.Choices.Select(choice => (choice.Key, choice.Choice));
            if (known is null)
            {
                var traced = new TracedEntry(id, entry, contributor.Level, [source], [.. choices]);
                found[id] = traced;
                order.Add(traced);
            }
            else
            {
                known.Choices.AddRange(choices);
            }

            foreach (var (given, from, role, pick) in contributor.Entries(id, character))
            {
                pending.Enqueue((given, new EntryOrigin(from, source.Root, role, pick)));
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
        (string Id, int Pick)[] owned =
            [.. OwnedIn(character, "entries").Select(entry => (entry.Id, entry.Pick)).Distinct()];
        var running = levels is null
            ? []
            : PluginTexts.Strings(PluginTexts.Field(character.GetProperty("choices"), levels.RunningKey), "entries");
        if (load is not null)
        {
            await load([.. owned.Select(entry => entry.Id), .. running]);
        }

        var contributorOf = await ContributorsAsync(character, find, levels, load);
        var open = new List<(string, JsonElement)>();
        var known = new HashSet<string>(StringComparer.Ordinal);
        void Open(string id, JsonElement? entry, int pick) =>
            open.AddRange(contributorOf(id, entry, pick).Choices.Select(choice => (choice.Key, choice.Choice)));

        foreach (var (id, pick) in owned)
        {
            var entry = await find(id);
            known.Add(RisingEntries.CurrentIdOf(id, entry));
            Open(id, entry, pick);
        }

        foreach (var id in running)
        {
            var entry = await find(id);
            if (!known.Contains(RisingEntries.CurrentIdOf(id, entry)))
            {
                Open(id, entry, 1);
            }
        }

        return open;
    }

    public static IEnumerable<(string Id, string? Role, int Pick)> OwnedIn(JsonElement owner, string property) =>
        PluginTexts.Items(owner, property).SelectMany(entry =>
            OwnedIn(entry, "children").Prepend(
                (entry.GetProperty("id").GetString()!, PluginTexts.String(entry, "as"),
                    PluginTexts.Number(entry, "pick") ?? 1)));

    private static async Task<Func<string, JsonElement?, int, Contributor>> ContributorsAsync(
        JsonElement character,
        Func<string, Task<JsonElement?>> find,
        EntryLevels? levels,
        Func<IReadOnlyCollection<string>, Task>? load)
    {
        var full = PluginTexts.Number(character, "level") ?? 1;
        if (levels is null)
        {
            return (_, entry, pick) => Contributor.Of(entry, character, full, pick);
        }

        (string Id, int Pick)[] wave = [.. Roots(character).Select(root => (root.Id, root.Source.Pick))];
        if (load is not null)
        {
            await load([.. wave.Select(root => root.Id)]);
        }

        var rising = await RisingEntries.OfAsync(character, full, find, levels);
        var reached = new Dictionary<(string Id, int Pick), Contributor>();
        var pending = new Queue<(string Id, int Pick, int Level)>(wave.Select(root => (root.Id, root.Pick, full)));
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
            var level = own?.Level ?? (levels.HasCharacterLevel(next.Id, entry) ? full : next.Level);
            var place = (RisingEntries.CurrentIdOf(next.Id, entry), next.Pick);
            // What an entry gives only grows with its level, so the highest one is found once nothing rises any more
            if (reached.TryGetValue(place, out var known) && known.Level >= level)
            {
                continue;
            }

            var contributor = Contributor.Of(GivingOf(entry, own, levels), character, level, next.Pick);
            reached[place] = contributor;
            foreach (var (id, _, _, pick) in contributor.Entries(next.Id, character))
            {
                pending.Enqueue((id, pick, level));
            }
        }

        return (id, entry, pick) => reached[(RisingEntries.CurrentIdOf(id, entry), pick)];
    }

    private static JsonElement? GivingOf(JsonElement? entry, RisingEntry? own, EntryLevels levels) =>
        entry is not { } found || own is { Level: 0 } ? null
        : own is { IsFirst: false } ? levels.AsLater(found)
        : found;

    private static IEnumerable<(string Id, EntryOrigin Source)> Roots(JsonElement character)
    {
        foreach (var (id, role, pick) in OwnedIn(character, "entries"))
        {
            yield return (id, new EntryOrigin(Owned, id, role, pick));
        }

        foreach (var (id, role, _) in OwnedIn(character, CharacterAdditions.Property))
        {
            yield return (id, new EntryOrigin(Added, id, role));
        }

        foreach (var choice in character.GetProperty("choices").EnumerateObject())
        {
            if (!choice.Name.Contains(':', StringComparison.Ordinal))
            {
                foreach (var (id, pick) in PickKeys.Numbered(PluginTexts.Strings(choice.Value, "entries")))
                {
                    yield return (id, new EntryOrigin(choice.Name, choice.Name, null, pick));
                }
            }
        }
    }
}
