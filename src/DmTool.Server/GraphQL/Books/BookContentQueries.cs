using DmTool.Application.Books.Queries.GetBookSection;
using DmTool.Application.Books.Queries.ListReadableBooks;
using DmTool.Application.Books.Queries.SearchBooks;
using DmTool.Domain.Campaigns;
using HotChocolate.Types.Pagination;
using Mediator;

namespace DmTool.Server.GraphQL.Books;

[ExtendObjectType<Query>]
internal static partial class BookContentQueries
{
    [GraphQLDescription("The books that are open in the campaign and have readable text, with their chapters and sections.")]
    public static async Task<IReadOnlyList<ReadableBookModel>> GetReadableBooksAsync(
        [ID("Campaign")] CampaignId campaignId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        [
            .. (await mediator.Send(new ListReadableBooksQuery(campaignId, locale), cancellationToken))
                .Select(ReadableBookModel.From),
        ];

    [GraphQLDescription("One section of a book. Null when it does not exist or its book is locked in the campaign.")]
    public static async Task<BookSectionModel?> GetBookSectionAsync(
        [ID("Campaign")] CampaignId campaignId,
        string bookId,
        string chapterId,
        string sectionId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        await mediator.Send(new GetBookSectionQuery(campaignId, bookId, chapterId, sectionId, locale), cancellationToken) is { } section
            ? BookSectionModel.From(section, campaignId)
            : null;

    [UsePaging(
        IncludeTotalCount = true,
        AllowBackwardPagination = false,
        DefaultPageSize = SearchBooksQuery.DefaultLimit,
        MaxPageSize = SearchBooksQuery.MaxLimit)]
    [GraphQLDescription("Full text search in the open books of the campaign. Needs at least two characters.")]
    public static async Task<Connection<BookSearchHitModel>> SearchBooksAsync(
        [ID("Campaign")] CampaignId campaignId,
        string search,
        string? bookId,
        int? first,
        string? after,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en")
    {
        var page = await mediator.Send(
            new SearchBooksQuery(
                campaignId,
                search,
                bookId,
                locale,
                OffsetCursor.StartAfter(after),
                first ?? SearchBooksQuery.DefaultLimit),
            cancellationToken);

        return OffsetCursor.ToConnection(
            page.Hits.Select(BookSearchHitModel.From), page.Offset, page.HasNextPage, page.TotalCount);
    }
}
