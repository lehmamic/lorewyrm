using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("Book")]
public sealed record BookModel(
    [property: GraphQLType<NonNullType<IdType>>] string Id,
    string SystemId,
    string RuleSystemName,
    string Name,
    [property: GraphQLDescription("False for open rules, which everyone may read without an assignment.")] bool IsLicensed,
    [property: GraphQLDescription("The version of the content pack.")] string Version,
    int EntryCount,
    int OwnerCount,
    [property: GraphQLDescription("The first names of those who have the book, in alphabetical order.")]
    IReadOnlyList<string> OwnerNames,
    [property: GraphQLDescription("The cover picture of the book. Null when no content pack brings one.")] string? CoverImageId,
    [property: GraphQLDescription("True when the book has text to read.")] bool HasText)
{
    public static BookModel From(BookResponse book) =>
        new(
            book.Id,
            book.SystemId,
            book.SystemName,
            book.Name,
            book.IsLicensed,
            book.Version,
            book.EntryCount,
            book.OwnerCount,
            book.OwnerNames,
            book.CoverImageId?.ToString(),
            book.HasText);
}
