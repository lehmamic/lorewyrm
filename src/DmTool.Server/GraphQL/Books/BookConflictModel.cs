using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("BookConflict")]
public sealed record BookConflictModel(
    [property: GraphQLType<NonNullType<IdType>>, GraphQLDescription("The book whose version applies.")] string ShownBookId,
    string ShownBookName,
    [property: GraphQLType<NonNullType<IdType>>] string ReplacedBookId,
    string ReplacedBookName,
    IReadOnlyList<ConflictingEntryModel> Entries)
{
    public static BookConflictModel From(BookConflictResponse conflict) =>
        new(
            conflict.ShownBookId,
            conflict.ShownBookName,
            conflict.ReplacedBookId,
            conflict.ReplacedBookName,
            [.. conflict.Entries.Select(ConflictingEntryModel.From)]);
}
