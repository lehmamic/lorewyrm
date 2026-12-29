using System.Text.Json;
using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters.Workflows;

// Twin of traceEntries and openChoices of the plugin API, both run fixtures/trace-cases.json
internal static class CharacterTrace
{
    public const string Owned = "owned";
    public const string Added = "added";

    // load fetches the entries of one level at once, find then answers without a query
    public static async Task<IReadOnlyList<TracedEntry>> OfAsync(
        JsonElement character,
        Func<string, Task<JsonElement?>> find,
        Func<IReadOnlyCollection<string>, Task>? load = null)
    {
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
            IReadOnlyList<(string Key, JsonElement Choice)> choices =
                entry is { } open ? [.. PluginPackReferences.OpenEntryChoices(open, character)] : [];
            var traced = new TracedEntry(id, entry, [source], choices);
            found[id] = traced;
            order.Add(traced);

            foreach (var grant in GrantsOf(traced, character).Where(grant => Text(grant, "type") == "entry"))
            {
                pending.Enqueue((
                    grant.GetProperty("entry").GetString()!,
                    new EntryOrigin(id, source.Root, Text(grant, "as"))));
            }

            foreach (var (key, choice) in choices)
            {
                var role = Text(choice, "type") == "pick" ? Text(choice, "grantAs") : null;
                foreach (var picked in PickedEntries(character, key))
                {
                    pending.Enqueue((picked, new EntryOrigin(key, source.Root, role)));
                }
            }
        }

        return order;
    }

    public static async Task<IReadOnlyList<(string Key, JsonElement Choice)>> OpenChoicesAsync(
        JsonElement character,
        Func<string, Task<JsonElement?>> find,
        Func<IReadOnlyCollection<string>, Task> load)
    {
        var open = new List<(string, JsonElement)>();
        string[] owned = [.. OwnedIn(character, "entries").Select(entry => entry.Id).Distinct(StringComparer.Ordinal)];
        await load(owned);
        foreach (var id in owned)
        {
            if (await find(id) is { } entry)
            {
                open.AddRange(PluginPackReferences.OpenEntryChoices(entry, character));
            }
        }

        return open;
    }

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
                foreach (var id in EntriesOf(choice.Value))
                {
                    yield return (id, new EntryOrigin(choice.Name, choice.Name, null));
                }
            }
        }
    }

    private static IEnumerable<JsonElement> GrantsOf(TracedEntry traced, JsonElement character)
    {
        if (traced.Entry is not { } entry)
        {
            return [];
        }

        var (_, steps) = PluginPackReferences.ReachedSteps(entry, character);
        var chosen = traced.Choices.SelectMany(open => ChosenOptions(character, open.Key, open.Choice));
        return Items(entry, "grants")
            .Concat(steps.SelectMany(step => Items(step, "grants")))
            .Concat(chosen.SelectMany(option => Items(option, "grants")));
    }

    private static IEnumerable<JsonElement> ChosenOptions(JsonElement character, string key, JsonElement choice)
    {
        var picked = character.GetProperty("choices").TryGetProperty(key, out var selection)
            ? Items(selection, "options").Select(option => option.GetString()).ToHashSet(StringComparer.Ordinal)
            : [];
        var offered = Text(choice, "type") == "table"
            ? Items(choice, "rows").Select(row => row.GetProperty("result"))
            : Items(choice, "options");
        return offered.Where(option => picked.Contains(Text(option, "id")));
    }

    private static IEnumerable<string> PickedEntries(JsonElement character, string key) =>
        character.GetProperty("choices").TryGetProperty(key, out var selection) ? EntriesOf(selection) : [];

    private static IEnumerable<string> EntriesOf(JsonElement selection) =>
        Items(selection, "entries").Select(id => id.GetString()!);

    private static IEnumerable<(string Id, string? Role)> OwnedIn(JsonElement owner, string property) =>
        Items(owner, property).SelectMany(entry =>
            OwnedIn(entry, "children").Prepend((entry.GetProperty("id").GetString()!, Text(entry, "as"))));

    private static IEnumerable<JsonElement> Items(JsonElement owner, string property) =>
        owner.TryGetProperty(property, out var items) ? items.EnumerateArray() : Enumerable.Empty<JsonElement>();

    private static string? Text(JsonElement owner, string property) =>
        owner.TryGetProperty(property, out var value) ? value.GetString() : null;
}
