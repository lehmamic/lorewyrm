using Mediator;

namespace DmTool.Application.Books.Queries.SearchBookOwners;

public sealed record SearchBookOwnersQuery(
    string? Text = null,
    int Offset = 0,
    int Limit = SearchBookOwnersQuery.DefaultLimit,
    string? BookId = null)
    : IQuery<BookOwnerPageResponse>
{
    public const int DefaultLimit = 20;
    public const int MaxLimit = 100;
}
