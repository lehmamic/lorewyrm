using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Books.Queries.ListReadableBooks;

public sealed class ListReadableBooksQueryHandler(
    ICampaignRepository campaigns,
    IBookContentRepository books,
    BookCatalog catalog,
    ICompendiumSourceAccess sourceAccess,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListReadableBooksQuery, IReadOnlyList<ReadableBookResponse>>
{
    public async ValueTask<IReadOnlyList<ReadableBookResponse>> Handle(
        ListReadableBooksQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var access = await sourceAccess.GetForAsync(campaign, includeOwnBooks: false, cancellationToken);
        var sections = await books.ListOutlineAsync(campaign.RuleSystemId, access, cancellationToken);
        var names = (await catalog.ListWithOpenSourcesAsync(cancellationToken))
            .ToDictionary(book => book.Id, book => book.NameIn(query.Locale));

        return
        [
            .. sections.GroupBy(section => section.Id.BookId)
                .Select(book => new ReadableBookResponse(
                    book.Key.Value,
                    names.GetValueOrDefault(book.Key, book.Key.Source),
                    book.Any(section => section.Kind == SourceKind.Book),
                    Chapters(book, query.Locale)))
                .OrderBy(book => book.Name, StringComparer.OrdinalIgnoreCase),
        ];
    }

    private static IReadOnlyList<ReadableChapterResponse> Chapters(IEnumerable<BookSectionOutline> sections, string locale) =>
        [
            .. sections.OrderBy(section => section.Position)
                .GroupBy(section => section.Id.Chapter)
                .Select(chapter => new ReadableChapterResponse(
                    chapter.Key,
                    chapter.First().ChapterTitle.Resolve(locale, chapter.First().OriginalLanguage).Text,
                    [
                        .. chapter.Select(section => new ReadableSectionResponse(
                            section.Id.Section, section.Title.Resolve(locale, section.OriginalLanguage).Text, section.Page)),
                    ])),
        ];
}
