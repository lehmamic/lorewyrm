using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Books.Queries.SearchBookOwners;

public sealed class SearchBookOwnersQueryHandler(
    IUserRepository users,
    IBookLicenseRepository licenses,
    IAuthorizationPolicy policy)
    : IQueryHandler<SearchBookOwnersQuery, BookOwnerPageResponse>
{
    public async ValueTask<BookOwnerPageResponse> Handle(SearchBookOwnersQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var limit = Math.Clamp(query.Limit, 1, SearchBookOwnersQuery.MaxLimit);
        var offset = Math.Max(query.Offset, 0);
        var text = string.IsNullOrWhiteSpace(query.Text) ? null : query.Text.Trim();
        var page = await users.SearchAsync(text, offset, limit, cancellationToken);

        return new BookOwnerPageResponse(
            await licenses.ToOwnersAsync(page.Users, cancellationToken),
            page.TotalCount,
            offset,
            offset + page.Users.Count < page.TotalCount);
    }
}
