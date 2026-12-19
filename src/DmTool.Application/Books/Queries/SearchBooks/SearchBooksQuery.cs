using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Queries.SearchBooks;

public sealed record SearchBooksQuery(
    CampaignId? CampaignId,
    string Text,
    string? BookId = null,
    string Locale = "en",
    int Offset = 0,
    int Limit = SearchBooksQuery.DefaultLimit,
    string? SystemId = null)
    : IQuery<BookSearchPageResponse>
{
    public const int DefaultLimit = 20;
    public const int MaxLimit = 100;
    public const int MinTextLength = 2;
}
