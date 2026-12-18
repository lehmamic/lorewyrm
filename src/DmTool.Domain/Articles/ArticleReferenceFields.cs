using System.Collections.Immutable;

namespace DmTool.Domain.Articles;

public static class ArticleReferenceFields
{
    public const string Role = "role";
    public const string Affiliation = "affiliation";
    public const string Residence = "residence";
    public const string LocatedIn = "locatedIn";
    public const string Seat = "seat";
    public const string Religion = "religion";
    public const string Owner = "owner";

    private static readonly ArticleReferenceField LocatedInField =
        new(LocatedIn, [ArticleCategory.Settlement, ArticleCategory.Geography, ArticleCategory.Country]);

    private static readonly ArticleReferenceField SeatField =
        new(Seat, [ArticleCategory.Settlement, ArticleCategory.Building, ArticleCategory.Country]);

    private static readonly ImmutableDictionary<ArticleCategory, ImmutableArray<ArticleReferenceField>> Catalog =
        new Dictionary<ArticleCategory, ImmutableArray<ArticleReferenceField>>
        {
            [ArticleCategory.Person] =
            [
                new(Role, [ArticleCategory.Profession, ArticleCategory.Title]),
                new(Affiliation, [ArticleCategory.Organisation, ArticleCategory.Military, ArticleCategory.Formation, ArticleCategory.Religion]),
                new(Residence, [ArticleCategory.Settlement, ArticleCategory.Building, ArticleCategory.Geography, ArticleCategory.Country]),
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
}
