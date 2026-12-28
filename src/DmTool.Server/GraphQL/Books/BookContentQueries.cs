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
    [GraphQLDescription("The books the viewer may read, in the campaign or, without one, of the rule system, with their chapters and sections. With a campaign the SRD and its unlocked books. Without one only the SRD, for administrators every book.")]
    public static async Task<IReadOnlyList<ReadableBookModel>> GetReadableBooksAsync(
        [ID("Campaign")] CampaignId? campaignId,
        [GraphQLDescription("Required without a campaign.")] string? systemId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        [
            .. (await mediator.Send(new ListReadableBooksQuery(campaignId, locale, systemId), cancellationToken))
                .Select(book => ReadableBookModel.From(book, campaignId)),
        ];

    [GraphQLDescription("One section of a book. Null when it does not exist or its book is locked for the viewer.")]
    public static async Task<BookSectionModel?> GetBookSectionAsync(
        [ID("Campaign")] CampaignId? campaignId,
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
    [GraphQLDescription("Full text search in the books the viewer may read. Without a campaign the rule system is required. Needs at least two characters.")]
    public static async Task<Connection<BookSearchHitModel>> SearchBooksAsync(
        [ID("Campaign")] CampaignId? campaignId,
        string search,
        string? bookId,
        [GraphQLDescription("Required without a campaign.")] string? systemId,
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
                first ?? SearchBooksQuery.DefaultLimit,
                systemId),
            cancellationToken);

        return OffsetCursor.ToConnection(
            page.Hits.Select(BookSearchHitModel.From), page.Offset, page.HasNextPage, page.TotalCount);
    }
}
