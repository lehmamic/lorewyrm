using DmTool.Application.Books;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Books;

[GraphQLName("BookOwner")]
public sealed record BookOwnerModel(
    [property: ID("BookOwner")] UserId Id,
    string? DisplayName,
    string? Email,
    [property: GraphQLType<NonNullType<ListType<NonNullType<IdType>>>>] IReadOnlyList<string> BookIds)
{
    public static BookOwnerModel From(BookOwnerResponse owner) =>
        new(UserId.From(owner.UserId), owner.DisplayName, owner.Email, owner.BookIds);
}
