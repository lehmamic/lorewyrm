using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

// What random tables name across packs: a missing entry only warns, a circle is refused.
internal static class RollTableRules
{
    public static PackFindings Check(IReadOnlyCollection<PackEntry> incoming, IReadOnlyCollection<PackEntry> installed)
    {
        PackEntry[] all = [.. incoming, .. installed];
        var ids = all.Select(entry => entry.Id.Value).ToHashSet(StringComparer.Ordinal);
        var renamed = all
            .SelectMany(entry => entry.Replaces.Select(replaced => (Former: replaced.Value, Current: entry.Id.Value)))
            .DistinctBy(claim => claim.Former)
            .ToDictionary(claim => claim.Former, claim => claim.Current, StringComparer.Ordinal);
        // An id that is still an entry stays valid, its successor takes over only once it is gone.
        string CurrentId(string id) => ids.Contains(id) ? id : renamed.GetValueOrDefault(id, id);

        var targets = new Dictionary<string, IReadOnlyList<string>>(StringComparer.Ordinal);
        var tables = new HashSet<string>(StringComparer.Ordinal);
        var named = new List<(PackEntry Table, string Id, bool IsTable)>();
        foreach (var entry in all.Where(entry => entry.RollTable is not null))
        {
            using var table = JsonDocument.Parse(entry.RollTable!);
            (string Id, bool IsTable)[] references = [.. RollTableChecks.NamedBy(table.RootElement).Distinct()];
            var id = entry.Id.Value;
            tables.Add(id);
            targets[id] =
            [
                .. targets.GetValueOrDefault(id, [])
                    .Concat(references.Where(reference => reference.IsTable).Select(reference => CurrentId(reference.Id)))
                    .Distinct(StringComparer.Ordinal),
            ];
            if (incoming.Contains(entry))
            {
                named.AddRange(references.Select(reference => (entry, reference.Id, reference.IsTable)));
            }
        }

        var incomingIds = incoming.Select(entry => entry.Id.Value).ToHashSet(StringComparer.Ordinal);
        string[] problems =
        [
            .. RollTableChecks.Circles(targets)
                .Where(circle => circle.Any(incomingIds.Contains))
                .Select(RollTableChecks.Describe),
        ];
        string[] warnings =
        [
            .. named.Select(reference => (reference, Current: CurrentId(reference.Id)) switch
                {
                    var (found, current) when !ids.Contains(current) =>
                        $"table '{found.Table.Id}' names '{found.Id}', which no installed pack has",
                    var (found, current) when found.IsTable && !tables.Contains(current) =>
                        $"table '{found.Table.Id}' rolls on '{found.Id}', which is no table",
                    _ => null,
                })
                .OfType<string>()
                .Distinct(StringComparer.Ordinal),
        ];

        return new PackFindings(problems, warnings);
    }
}
