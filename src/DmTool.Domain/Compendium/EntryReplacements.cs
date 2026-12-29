namespace DmTool.Domain.Compendium;

public sealed class EntryReplacements
{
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

    public IReadOnlyList<EntryReplacement> Chosen { get; private init; } = [];

    public bool IsEmpty => _targets.Count == 0;

    public static EntryReplacements Of(IReadOnlyCollection<ReplacementClaim> claims, IReadOnlySet<CompendiumEntryId> active)
    {
        var successors = claims
            .GroupBy(claim => claim.Replaces)
            .ToDictionary(
                group => group.Key,
                group => group.OrderByDescending(claim => claim.IsChosen)
                    .ThenByDescending(claim => claim.IsActive)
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
                .Select(target => new EntryReplacement(target.Key, target.Value)))
        {
            Chosen = [.. claims.Where(claim => claim.IsChosen).Select(claim => new EntryReplacement(claim.Replaces, claim.By))],
        };
    }

    public static EntryReplacements OfPairs(IReadOnlyCollection<EntryReplacement> pairs) =>
        new(pairs.Select(pair => KeyValuePair.Create(pair.From, pair.To)), pairs);

    public CompendiumEntryId Resolve(CompendiumEntryId id) => _targets.GetValueOrDefault(id.Value, id);

    public IReadOnlyList<string> ReplacedBy(CompendiumEntryId id) => [.. _sources[id]];

    public EntryReplacements Only(IReadOnlyCollection<EntryReplacement> pairs) => OfPairs([.. Effective.Intersect(pairs)]);

    public string InId(string value)
    {
        var id = EntryReferenceSyntax.IdOf(value);
        return _targets.TryGetValue(id, out var target) ? target.Value + value[id.Length..] : value;
    }

    public string InMarkdown(string text) =>
        IsEmpty
            ? text
            : EntryReferenceSyntax.RewriteLinks(
                text, id => _targets.TryGetValue(id, out var target) ? target.Value : null);
}
