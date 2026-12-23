using DmTool.Domain.RuleSystems;

namespace DmTool.Domain.Compendium;

public sealed class SourceAccess(IReadOnlyList<IReadOnlySet<BookId>> tiers)
{
    public SourceAccess(IReadOnlySet<BookId> openBooks)
        : this([openBooks])
    {
    }

    public static SourceAccess OnlyOpen { get; } = new(new HashSet<BookId>());

    public IReadOnlyList<IReadOnlySet<BookId>> Tiers { get; } = [.. tiers.Where(tier => tier.Count > 0)];

    public IReadOnlySet<BookId> OpenBooks { get; } = tiers.SelectMany(tier => tier).ToHashSet();

    public bool IsUnlocked(RuleSystemId system, string source, SourceKind kind) => RankOf(system, source, kind) is not null;

    public bool IsUnlocked(BookId book, SourceKind kind) => IsUnlocked(book.SystemId, book.Source, kind);

    public T? Choose<T>(RuleSystemId system, IEnumerable<T> views, Func<T, (string Source, SourceKind Kind)> sourceOf)
        where T : class
    {
        T? best = null;
        var bestRank = int.MaxValue;
        foreach (var view in views)
        {
            var (source, kind) = sourceOf(view);
            if (RankOf(system, source, kind) is { } rank && rank < bestRank)
            {
                (best, bestRank) = (view, rank);
            }
        }

        return best;
    }

    public int TierOf(BookId book) =>
        Enumerable.Range(0, Tiers.Count).FirstOrDefault(index => Tiers[index].Contains(book), Tiers.Count);

    public SourceAccess Preferring(string? source)
    {
        var preferred = OpenBooks.Where(book => book.Source == source).ToHashSet();
        return preferred.Count == 0
            ? this
            : new SourceAccess([preferred, .. Tiers.Select(IReadOnlySet<BookId> (tier) => tier.Except(preferred).ToHashSet())]);
    }

    public SourceAccess FollowedBy(SourceAccess other) =>
        new([.. Tiers, .. other.Tiers.Select(IReadOnlySet<BookId> (tier) => tier.Except(OpenBooks).ToHashSet())]);

    public IReadOnlyList<string> OpenSourcesOf(RuleSystemId system) => [.. OpenTiersOf(system).SelectMany(tier => tier)];

    public IReadOnlyList<IReadOnlyList<string>> OpenTiersOf(RuleSystemId system) =>
    [
        .. Tiers
            .Select(IReadOnlyList<string> (tier) => [.. tier.Where(book => book.SystemId == system).Select(book => book.Source)])
            .Where(tier => tier.Count > 0),
    ];

    private int? RankOf(RuleSystemId system, string source, SourceKind kind)
    {
        if (kind == SourceKind.Srd)
        {
            return Tiers.Count;
        }

        for (var rank = 0; rank < Tiers.Count; rank++)
        {
            if (Tiers[rank].Any(book => book.SystemId == system && book.Source == source))
            {
                return rank;
            }
        }

        return null;
    }
}
