using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class ReplacementRules
{
    public static ReplacementFindings Check(
        IReadOnlyCollection<ReplacementEntry> incoming, IReadOnlyCollection<ReplacementEntry> installed)
    {
        Claim[] claims =
        [
            .. incoming.SelectMany(entry => ClaimsOf(entry, isIncoming: true)),
            .. installed.SelectMany(entry => ClaimsOf(entry, isIncoming: false)),
        ];
        var packsOf = incoming.Concat(installed)
            .GroupBy(entry => entry.Id)
            .ToDictionary(group => group.Key, group => group.Select(entry => entry.Pack).Distinct().ToArray());
        var incomingIds = incoming.Select(entry => entry.Id).ToHashSet();
        var inSamePack = claims.Where(claim => packsOf.TryGetValue(claim.Replaces, out var packs) && packs.Contains(claim.Pack))
            .ToArray();

        string[] problems =
        [
            .. inSamePack.Where(claim => claim.IsIncoming)
                .Select(claim => $"{claim.Pack}: {claim.By} replaces {claim.Replaces}, which is still an entry of this pack"),
            .. claims.Where(claim => claim.IsIncoming
                    && (claim.By.SystemId != claim.Replaces.SystemId || claim.By.Type != claim.Replaces.Type))
                .Select(claim => $"{claim.Pack}: {claim.By} replaces {claim.Replaces}, which has another type or rule system"),
            .. ReplacedTwice(claims),
            .. Circles(claims),
        ];
        string[] warnings =
        [
            .. claims.Except(inSamePack)
                .Where(claim => claim.IsIncoming || incomingIds.Contains(claim.Replaces))
                .SelectMany(claim => packsOf.GetValueOrDefault(claim.Replaces, []).Select(pack =>
                    $"{claim.Replaces} is still an entry of {pack}, so it stays valid there and {claim.By} replaces it only once that entry is gone.")),
        ];

        return new ReplacementFindings([.. problems.Distinct()], [.. warnings.Distinct()]);
    }

    private static IEnumerable<Claim> ClaimsOf(ReplacementEntry entry, bool isIncoming) =>
        entry.Replaces.Select(replaced => new Claim(entry.Id, replaced, entry.Pack, isIncoming));

    private static IEnumerable<string> ReplacedTwice(IReadOnlyCollection<Claim> claims) =>
        claims.GroupBy(claim => claim.Replaces)
            .Where(group => group.Any(claim => claim.IsIncoming) && group.DistinctBy(claim => claim.By).Skip(1).Any())
            .Select(group =>
                $"{group.Key} is replaced by more than one entry: {string.Join(", ", group.DistinctBy(claim => claim.By).Select(claim => $"{claim.By} ({claim.Pack})"))}");

    private static IEnumerable<string> Circles(IReadOnlyCollection<Claim> claims)
    {
        var successors = claims.Where(claim => claim.By != claim.Replaces).ToLookup(claim => claim.Replaces, claim => claim.By);
        var reported = new HashSet<CompendiumEntryId>();
        foreach (var claim in claims.Where(claim => claim.IsIncoming && claim.By != claim.Replaces))
        {
            if (!reported.Contains(claim.Replaces) && FindPath(claim.By, claim.Replaces, successors) is { } path)
            {
                reported.UnionWith(path);
                yield return $"the replacements form a circle: {string.Join(" -> ", path.Prepend(claim.Replaces))}";
            }
        }
    }

    private static IReadOnlyList<CompendiumEntryId>? FindPath(
        CompendiumEntryId start, CompendiumEntryId end, ILookup<CompendiumEntryId, CompendiumEntryId> successors)
    {
        var visited = new HashSet<CompendiumEntryId> { start };
        var paths = new Queue<CompendiumEntryId[]>([[start]]);
        while (paths.TryDequeue(out var path))
        {
            if (path[^1] == end)
            {
                return path;
            }

            foreach (var next in successors[path[^1]].Where(visited.Add))
            {
                paths.Enqueue([.. path, next]);
            }
        }

        return null;
    }

    private sealed record Claim(CompendiumEntryId By, CompendiumEntryId Replaces, string Pack, bool IsIncoming);
}
