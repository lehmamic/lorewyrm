using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Books.Queries.SearchBookOwners;

public sealed class SearchBookOwnersQueryHandler(
    IUserRepository users,
    IBookLicenseRepository licenses,
    BookCatalog catalog,
    IAuthorizationPolicy policy)
    : IQueryHandler<SearchBookOwnersQuery, BookOwnerPageResponse>
{
    public async ValueTask<BookOwnerPageResponse> Handle(SearchBookOwnersQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var limit = Math.Clamp(query.Limit, 1, SearchBookOwnersQuery.MaxLimit);
        var offset = Math.Max(query.Offset, 0);
        var text = string.IsNullOrWhiteSpace(query.Text) ? null : query.Text.Trim();
        var page = await users.SearchAsync(text, await ListOwnersAsync(query.BookId, cancellationToken), offset, limit, cancellationToken);

        return new BookOwnerPageResponse(
            await licenses.ToOwnersAsync(page.Users, catalog, cancellationToken),
            page.TotalCount,
            offset,
            offset + page.Users.Count < page.TotalCount);
    }

    private async Task<IReadOnlyCollection<UserId>?> ListOwnersAsync(string? bookId, CancellationToken cancellationToken) =>
        bookId is null
            ? null
            : [.. (await licenses.ListByBooksAsync([BookCatalog.Parse(bookId)], cancellationToken)).Select(license => license.UserId)];
}
