using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Books.Queries.ListBooks;

public sealed class ListBooksQueryHandler(BookCatalog catalog, IAuthorizationPolicy policy)
    : IQueryHandler<ListBooksQuery, IReadOnlyList<BookResponse>>
{
    public async ValueTask<IReadOnlyList<BookResponse>> Handle(ListBooksQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        return [.. (await catalog.ListAsync(cancellationToken)).Select(book => book.ToResponse(query.Locale))];
    }
}
