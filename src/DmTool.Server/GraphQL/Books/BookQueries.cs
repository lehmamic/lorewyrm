using DmTool.Application.Books.Queries.ListBooks;
using DmTool.Application.Books.Queries.SearchBookOwners;
using HotChocolate.Types.Pagination;
using Mediator;

namespace DmTool.Server.GraphQL.Books;

[ExtendObjectType<Query>]
internal static partial class BookQueries
{
    [GraphQLDescription("The books of all imported content packs. Only for administrators.")]
    public static async Task<IReadOnlyList<BookModel>> GetBooksAsync(
        [Service] IMediator mediator,
        [IsSelected("hasText")] bool includeText,
        CancellationToken cancellationToken,
        string locale = "en",
        [GraphQLDescription("Also lists the open rules, such as the SRD.")] bool includeOpen = false) =>
        
        [
            .. (await mediator.Send(new ListBooksQuery(locale, includeOpen, includeText), cancellationToken))
                .Select(BookModel.From),
        ];

    [UsePaging(
        IncludeTotalCount = true,
        AllowBackwardPagination = false,
        DefaultPageSize = SearchBookOwnersQuery.DefaultLimit,
        MaxPageSize = SearchBookOwnersQuery.MaxLimit)]
    [GraphQLDescription("Users who signed in at least once, found by name or email, with their books. Only for administrators.")]
    public static async Task<Connection<BookOwnerModel>> GetBookOwnersAsync(
        string? search,
        [GraphQLType<IdType>, GraphQLDescription("Only those who have this book.")] string? bookId,
        int? first,
        string? after,
        [Service] IMediator mediator,
        CancellationToken cancellationToken)
    {
        var page = await mediator.Send(
            new SearchBookOwnersQuery(
                search, OffsetCursor.StartAfter(after), first ?? SearchBookOwnersQuery.DefaultLimit, bookId),
            cancellationToken);

        return OffsetCursor.ToConnection(
            page.Owners.Select(BookOwnerModel.From), page.Offset, page.HasNextPage, page.TotalCount);
    }
}
