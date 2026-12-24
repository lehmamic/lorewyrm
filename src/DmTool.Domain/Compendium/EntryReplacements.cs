using System.Text.RegularExpressions;

namespace DmTool.Domain.Compendium;

public sealed partial class EntryReplacements
{
    private const char ChoiceSeparator = '#';

    private readonly Dictionary<string, CompendiumEntryId> _targets;
    private readonly ILookup<CompendiumEntryId, string> _sources;

    private EntryReplacements(
        IEnumerable<KeyValuePair<CompendiumEntryId, CompendiumEntryId>> targets, IEnumerable<EntryReplacement> effective)
    {
        _targets = targets.ToDictionary(target => target.Key.Value, target => target.Value, StringComparer.Ordinal);
        _sources = _targets.OrderBy(target => target.Key, StringComparer.Ordinal)
            .ToLookup(target => target.Value, target => target.Key);
        Effective = [.. effective.OrderBy(replacement => replacement.From.Value, StringComparer.Ordinal)];
    }

    public IReadOnlyList<EntryReplacement> Effective { get; }

    public bool IsEmpty => _targets.Count == 0;

    public static EntryReplacements Of(IEnumerable<ReplacementClaim> claims, IReadOnlySet<CompendiumEntryId> active)
    {
        var successors = claims
            .GroupBy(claim => claim.Replaces)
            .ToDictionary(
                group => group.Key,
                group => group.OrderByDescending(claim => claim.IsActive)
                    .ThenBy(claim => claim.By.Value, StringComparer.Ordinal)
                    .First()
                    .By);

        CompendiumEntryId Last(CompendiumEntryId id)
        {
            var current = id;
            var visited = new HashSet<CompendiumEntryId> { id };
            while (!active.Contains(current) && successors.TryGetValue(current, out var next))
            {
                if (!visited.Add(next))
                {
                    return id;
                }

                current = next;
            }

            return current;
        }

        var targets = successors.Keys
            .Select(id => KeyValuePair.Create(id, Last(id)))
            .Where(target => target.Key != target.Value)
            .ToArray();
        return new EntryReplacements(
            targets,
            targets.Where(target => active.Contains(target.Value))
                .Select(target => new EntryReplacement(target.Key, target.Value)));
    }

    public CompendiumEntryId Resolve(CompendiumEntryId id) => _targets.GetValueOrDefault(id.Value, id);

    public IReadOnlyList<string> ReplacedBy(CompendiumEntryId id) => [.. _sources[id]];

    public EntryReplacements Only(IReadOnlyCollection<EntryReplacement> pairs)
    {
        var kept = Effective.Intersect(pairs).ToArray();
        return new EntryReplacements(kept.Select(pair => KeyValuePair.Create(pair.From, pair.To)), kept);
    }

    public string InId(string value)
    {
        var separator = value.IndexOf(ChoiceSeparator, StringComparison.Ordinal);
        var id = separator < 0 ? value : value[..separator];
        return _targets.TryGetValue(id, out var target) ? target.Value + value[id.Length..] : value;
    }

    public string InMarkdown(string text) =>
        IsEmpty
            ? text
            : EntryLinkTarget().Replace(
                text,
                match => _targets.TryGetValue(match.Groups["id"].Value, out var target) ? $"entry:{target.Value}" : match.Value);

    [GeneratedRegex(@"(?<=\]\(\s*<?|\]:[ \t]*<?|<)entry:(?<id>[^)\s>]+)")]
    private static partial Regex EntryLinkTarget();
}
