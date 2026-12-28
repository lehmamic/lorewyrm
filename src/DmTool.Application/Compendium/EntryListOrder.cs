using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

// The same rule as entrySections of the plugin API, both pass entry-order-cases.json.
public sealed class EntryListOrder
{
    private static readonly ConcurrentDictionary<string, EntryListOrder> Parsed = new(StringComparer.Ordinal);

    private readonly IReadOnlyDictionary<string, TypeOrder> _types;

    private EntryListOrder(IReadOnlyDictionary<string, TypeOrder> types) => _types = types;

    public static EntryListOrder None { get; } = new(new Dictionary<string, TypeOrder>(StringComparer.Ordinal));

    public static EntryListOrder Of(RulePlugin plugin) => Parsed.GetOrAdd(plugin.ContentHash, _ => Parse(plugin.Pack));

    public static EntryListOrder Parse(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return ContentPackJson.Optional(document.RootElement, "entryViews") is { } views
            ? new EntryListOrder(views.EnumerateObject().ToDictionary(view => view.Name, view => Read(view.Value), StringComparer.Ordinal))
            : None;
    }

    public bool Orders(IReadOnlyList<string> types) =>
        types.Any(type => _types.TryGetValue(type, out var order) && (order.Groups.Count > 0 || order.Sort.Count > 0));

    public bool ReadsData(IReadOnlyList<string> types) =>
        types.Any(type => _types.TryGetValue(type, out var order) && order.Sort.Count > 0);

    public IReadOnlyList<string> Sort(IReadOnlyList<string> types, IEnumerable<ListedEntry> entries)
    {
        if (!Orders(types))
        {
            return [.. entries.OrderBy(entry => entry.Name, StringComparer.Ordinal)
                .ThenBy(entry => entry.Id, StringComparer.Ordinal)
                .Select(entry => entry.Id)];
        }

        string[] listed = [.. types.Distinct(StringComparer.Ordinal)];
        var sections = new Dictionary<(string Type, string? Group), int>();
        foreach (var type in listed)
        {
            var groups = _types.GetValueOrDefault(type)?.Groups ?? [];
            foreach (var group in groups.Count > 0 ? groups.Select(group => group.Id) : [null])
            {
                sections.TryAdd((type, group), sections.Count);
            }
        }

        return
        [
            .. entries
                .Select(entry => Rank(entry, listed, sections))
                .OrderBy(ranked => ranked.Section)
                .ThenBy(ranked => ranked.Type)
                .ThenBy(ranked => ranked.Numbers, NumbersComparer.Instance)
                .ThenBy(ranked => ranked.Entry.Name, StringComparer.Ordinal)
                .ThenBy(ranked => ranked.Entry.Id, StringComparer.Ordinal)
                .Select(ranked => ranked.Entry.Id),
        ];
    }

    private Ranked Rank(ListedEntry entry, string[] listed, Dictionary<(string Type, string? Group), int> sections)
    {
        var position = Array.IndexOf(listed, entry.Type);
        var order = position < 0 ? null : _types.GetValueOrDefault(entry.Type);
        var group = order?.Groups.FirstOrDefault(group => group.Matches(entry.Tags))?.Id;
        var section = sections.TryGetValue((entry.Type, group), out var found) ? found : int.MaxValue;
        return new Ranked(entry, section, position < 0 ? listed.Length : position, Numbers(entry.Data, order?.Sort ?? []));
    }

    private static double[] Numbers(string? data, IReadOnlyList<string[]> paths)
    {
        if (paths.Count == 0)
        {
            return [];
        }

        using var document = JsonDocument.Parse(data ?? "{}");
        return [.. paths.Select(path => NumberAt(document.RootElement, path))];
    }

    private static double NumberAt(JsonElement data, string[] path)
    {
        var node = data;
        foreach (var key in path)
        {
            if (node.ValueKind == JsonValueKind.Object && node.TryGetProperty(key, out var property))
            {
                node = property;
            }
            else if (node.ValueKind == JsonValueKind.Array
                     && int.TryParse(key, NumberStyles.None, CultureInfo.InvariantCulture, out var index)
                     && index < node.GetArrayLength())
            {
                node = node[index];
            }
            else
            {
                return double.PositiveInfinity;
            }
        }

        return node.ValueKind == JsonValueKind.Number ? node.GetDouble() : double.PositiveInfinity;
    }

    private static TypeOrder Read(JsonElement view) =>
        new(
            ContentPackJson.Optional(view, "groups") is { } groups
                ?
                [
                    .. groups.EnumerateArray().Select(group => new TagGroup(
                        ContentPackJson.String(group, "id"), Strings(group, "tags"), Strings(group, "anyTags"))),
                ]
                : [],
            [.. Strings(view, "sort")?.Select(path => path.Split('.')) ?? []]);

    private static IReadOnlyList<string>? Strings(JsonElement value, string name) =>
        ContentPackJson.Optional(value, name) is { } list ? [.. list.EnumerateArray().Select(item => item.GetString()!)] : null;

    private sealed record TypeOrder(IReadOnlyList<TagGroup> Groups, IReadOnlyList<string[]> Sort);

    private sealed record TagGroup(string Id, IReadOnlyList<string>? Tags, IReadOnlyList<string>? AnyTags)
    {
        public bool Matches(IReadOnlyCollection<string> tags) =>
            Tags?.All(tags.Contains) != false && AnyTags?.Any(tags.Contains) != false;
    }

    private sealed record Ranked(ListedEntry Entry, int Section, int Type, double[] Numbers);

    private sealed class NumbersComparer : IComparer<double[]>
    {
        public static NumbersComparer Instance { get; } = new();

        public int Compare(double[]? left, double[]? right) =>
            left!.Zip(right!, (first, second) => first.CompareTo(second)).FirstOrDefault(result => result != 0);
    }
}
