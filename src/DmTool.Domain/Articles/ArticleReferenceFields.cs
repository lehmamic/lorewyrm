using System.Collections.Immutable;

namespace DmTool.Domain.Articles;

public static class ArticleReferenceFields
{
    public const string Faction = "faction";
    public const string Location = "location";
    public const string LocatedIn = "locatedIn";
    public const string Seat = "seat";
    public const string Religion = "religion";
    public const string Owner = "owner";

    public const string FormerRole = "role";
    public const string FormerAffiliation = "affiliation";
    public const string FormerResidence = "residence";

    private static readonly ImmutableDictionary<string, string> CurrentNames =
        new Dictionary<string, string> { [FormerAffiliation] = Faction, [FormerResidence] = Location }
            .ToImmutableDictionary();

    private static readonly ImmutableDictionary<string, string> FormerNames =
        CurrentNames.ToImmutableDictionary(names => names.Value, names => names.Key);

    private static readonly ArticleReferenceField LocatedInField =
        new(LocatedIn, [ArticleCategory.Settlement, ArticleCategory.Geography, ArticleCategory.Country]);

    private static readonly ArticleReferenceField SeatField =
        new(Seat, [ArticleCategory.Settlement, ArticleCategory.Building, ArticleCategory.Country]);

    private static readonly ImmutableDictionary<ArticleCategory, ImmutableArray<ArticleReferenceField>> Catalog =
        new Dictionary<ArticleCategory, ImmutableArray<ArticleReferenceField>>
        {
            [ArticleCategory.Person] =
            [
                new(Faction, [ArticleCategory.Organisation, ArticleCategory.Military, ArticleCategory.Formation, ArticleCategory.Religion]),
                new(Location, [ArticleCategory.Settlement, ArticleCategory.Building, ArticleCategory.Geography, ArticleCategory.Country]),
            ],
            [ArticleCategory.Settlement] = [LocatedInField],
            [ArticleCategory.Building] = [LocatedInField],
            [ArticleCategory.Geography] = [LocatedInField],
            [ArticleCategory.Organisation] = [SeatField],
            [ArticleCategory.Military] = [SeatField],
            [ArticleCategory.Formation] = [SeatField],
            [ArticleCategory.Deity] = [new(Religion, [ArticleCategory.Religion])],
            [ArticleCategory.Item] = [new(Owner, [ArticleCategory.Person, ArticleCategory.Organisation])],
        }.ToImmutableDictionary();

    public static ImmutableArray<ArticleReferenceField> For(ArticleCategory category) =>
        Catalog.TryGetValue(category, out var fields) ? fields : [];

    public static bool Has(ArticleCategory category, string field) =>
        For(category).Any(candidate => candidate.Name == field);

    public static string CurrentNameOf(string field) => CurrentNames.GetValueOrDefault(field, field);

    public static string? FormerNameOf(string field) => FormerNames.GetValueOrDefault(field);

    public static IReadOnlyList<T> WithCurrentNames<T>(
        IReadOnlyList<T> references, Func<T, string> fieldOf, Func<T, string, T> rename)
    {
        var fields = references.Select(fieldOf).ToHashSet();

        return
        [
            .. references
                .Where(reference => CurrentNameOf(fieldOf(reference)) == fieldOf(reference)
                                    || !fields.Contains(CurrentNameOf(fieldOf(reference))))
                .Select(reference => rename(reference, CurrentNameOf(fieldOf(reference)))),
        ];
    }

    public static IReadOnlyList<T> WithFormerNames<T>(
        IReadOnlyList<T> references, Func<T, string> fieldOf, Func<T, string, T> rename) =>
        [
            .. references,
            .. references
                .Where(reference => FormerNameOf(fieldOf(reference)) is not null)
                .Select(reference => rename(reference, FormerNameOf(fieldOf(reference))!)),
        ];
}
