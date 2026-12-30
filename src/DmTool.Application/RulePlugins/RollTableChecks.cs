using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace DmTool.Application.RulePlugins;

// The rules of random tables, with the texts of rollTableErrors in the plugin API.
internal static partial class RollTableChecks
{
    private const int MaxDice = 100;
    private const int MaxSides = 1000;
    private const long Huge = 1_000_000_000_000;

    public static void Check(JsonElement pack, List<string> errors)
    {
        var entries = pack.TryGetProperty("entries", out var list) ? list.EnumerateArray().ToArray() : [];
        var current = new Dictionary<string, string>(StringComparer.Ordinal);
        var byId = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var entry in entries)
        {
            var id = entry.GetProperty("id").GetString()!;
            byId[id] = entry;
            if (entry.TryGetProperty("replaces", out var replaces))
            {
                foreach (var former in replaces.EnumerateArray())
                {
                    current[former.GetString()!] = id;
                }
            }
        }

        var targets = new Dictionary<string, IReadOnlyList<string>>(StringComparer.Ordinal);
        foreach (var entry in entries)
        {
            if (!entry.TryGetProperty("rollTable", out var table))
            {
                continue;
            }

            var id = entry.GetProperty("id").GetString()!;
            var named = NamedBy(table).Where(reference => reference.IsTable).Select(reference => reference.Id).Distinct().ToArray();
            targets[id] = [.. named.Select(target => current.GetValueOrDefault(target, target)).Distinct()];
            CheckRows(id, table, errors);
            errors.AddRange(named
                .Where(target => byId.TryGetValue(current.GetValueOrDefault(target, target), out var other)
                    && !other.TryGetProperty("rollTable", out _))
                .Select(target => $"table '{id}' rolls on '{target}', which is no table"));
        }

        errors.AddRange(Circles(targets).Select(Describe));
    }

    public static string Describe(IReadOnlyList<string> circle) => $"tables form a circle: {string.Join(" -> ", circle)}";

    public static IEnumerable<(string Id, bool IsTable)> NamedBy(JsonElement table)
    {
        foreach (var result in Results(table))
        {
            if (result.TryGetProperty("entry", out var entry))
            {
                yield return (entry.GetString()!, false);
            }
            else if (result.TryGetProperty("table", out var other))
            {
                yield return (other.GetString()!, true);
            }
        }
    }

    // Each circle once, found by a depth first search without recursion, as a pack can chain many tables.
    public static IReadOnlyList<IReadOnlyList<string>> Circles(IReadOnlyDictionary<string, IReadOnlyList<string>> targets)
    {
        var found = new List<IReadOnlyList<string>>();
        var done = new HashSet<string>(StringComparer.Ordinal);
        var path = new List<(string Id, int Next)>();
        var onPath = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var start in targets.Keys.Where(start => !done.Contains(start)))
        {
            path.Add((start, 0));
            onPath[start] = 0;
            while (path.Count > 0)
            {
                var (id, next) = path[^1];
                if (!targets.TryGetValue(id, out var named) || next >= named.Count)
                {
                    path.RemoveAt(path.Count - 1);
                    onPath.Remove(id);
                    done.Add(id);
                    continue;
                }

                path[^1] = (id, next + 1);
                var target = named[next];
                if (onPath.TryGetValue(target, out var from))
                {
                    found.Add([.. path.Skip(from).Select(step => step.Id), target]);
                }
                else if (!done.Contains(target))
                {
                    onPath[target] = path.Count;
                    path.Add((target, 0));
                }
            }
        }

        return found;
    }

    private static IEnumerable<JsonElement> Results(JsonElement table) =>
        table.GetProperty("rows").EnumerateArray().SelectMany(row => row.GetProperty("results").EnumerateArray());

    private static void CheckRows(string id, JsonElement table, List<string> errors)
    {
        var dice = table.GetProperty("dice").GetString()!;
        errors.AddRange(Expressions(table)
            .Where(expression => Parse(expression).IsTooLarge)
            .Distinct()
            .Select(expression =>
                $"table '{id}' has the dice {expression}, the app rolls at most {MaxDice} dice with at most {MaxSides} sides"));

        var ranges = table.GetProperty("rows").EnumerateArray().Select(RangeOf).ToArray();
        errors.AddRange(ranges
            .Where(range => range.Min > range.Max)
            .Select(range => $"table '{id}' has the range {range}, whose end is before its start"));
        var die = Parse(dice);
        if (die.IsTooLarge)
        {
            return;
        }

        var valid = ranges.Where(range => range.Min <= range.Max).ToArray();
        errors.AddRange(valid
            .Where(range => range.Min < die.Total.Min || range.Max > die.Total.Max)
            .Select(range => $"table '{id}' has the range {range}, but {dice} rolls {die.Total.Min} to {die.Total.Max}"));
        var (overlaps, gaps) = Coverage(valid, die.Total);
        errors.AddRange(overlaps.Select(range => $"table '{id}' has more than one row for {range}"));
        errors.AddRange(gaps.Select(range => $"table '{id}' has no row for {range}"));
    }

    private static IEnumerable<string> Expressions(JsonElement table)
    {
        yield return table.GetProperty("dice").GetString()!;
        foreach (var result in Results(table))
        {
            if (result.TryGetProperty("money", out var money))
            {
                yield return money.GetString()!;
            }

            if (result.TryGetProperty("count", out var count) && count.ValueKind == JsonValueKind.String)
            {
                yield return count.GetString()!;
            }
        }
    }

    private static Range RangeOf(JsonElement row)
    {
        var when = row.GetProperty("when");
        return when.ValueKind == JsonValueKind.Object
            ? new Range(Total(when.GetProperty("min")), Total(when.GetProperty("max")))
            : new Range(Total(when), Total(when));

        // The schema bounds the totals; a whole number such as 7.0 is allowed.
        static long Total(JsonElement value) => (long)value.GetDouble();
    }

    private static (List<Range> Overlaps, List<Range> Gaps) Coverage(IReadOnlyList<Range> ranges, Range die)
    {
        var overlaps = new List<Range>();
        var gaps = new List<Range>();
        var next = die.Min;
        foreach (var (min, max) in ranges
            .Select(range => new Range(Math.Max(range.Min, die.Min), Math.Min(range.Max, die.Max)))
            .Where(range => range.Min <= range.Max)
            .OrderBy(range => range.Min))
        {
            if (min < next)
            {
                var overlap = new Range(min, Math.Min(max, next - 1));
                if (overlaps.Count > 0 && overlap.Min <= overlaps[^1].Max + 1)
                {
                    overlaps[^1] = overlaps[^1] with { Max = Math.Max(overlaps[^1].Max, overlap.Max) };
                }
                else
                {
                    overlaps.Add(overlap);
                }
            }
            else if (min > next)
            {
                gaps.Add(new Range(next, min - 1));
            }

            next = Math.Max(next, max + 1);
        }

        if (next <= die.Max)
        {
            gaps.Add(new Range(next, die.Max));
        }

        return (overlaps, gaps);
    }

    private static (bool IsTooLarge, Range Total) Parse(string expression)
    {
        var match = Expression().Match(expression);
        var count = Number(match.Groups["count"].Value);
        var sides = Number(match.Groups["sides"].Value);
        var kept = match.Groups["keep"].Success ? Math.Min(Number(match.Groups["keep"].Value), count) : count;
        var bonus = match.Groups["bonus"].Success ? Number(match.Groups["bonus"].Value) : 0;

        return count > MaxDice || sides > MaxSides
            ? (true, new Range(0, 0))
            : (false, new Range(kept + bonus, (kept * sides) + bonus));

        static long Number(string text) =>
            long.TryParse(text, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var number)
                ? Math.Clamp(number, -Huge, Huge)
                : text.StartsWith('-') ? -Huge : Huge;
    }

    [GeneratedRegex(@"^(?<count>\d+)d(?<sides>\d+)(?:k[hl](?<keep>\d+))?(?<bonus>[+-]\d+)?$")]
    private static partial Regex Expression();

    private readonly record struct Range(long Min, long Max)
    {
        public override string ToString() => Min == Max ? $"{Min}" : $"{Min} to {Max}";
    }
}
