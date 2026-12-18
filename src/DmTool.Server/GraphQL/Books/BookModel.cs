using DmTool.Application.Books;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("Book")]
public sealed record BookModel([property: GraphQLType<NonNullType<IdType>>] string Id, string SystemId, string Name)
{
    public static BookModel From(BookResponse book) => new(book.Id, book.SystemId, book.Name);
}
