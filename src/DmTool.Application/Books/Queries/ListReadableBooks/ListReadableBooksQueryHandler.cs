using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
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
        var campaign = await campaigns.LoadReadableAsync(query.CampaignId, policy, cancellationToken);
        var systemId = BookReading.SystemOf(campaign, query.SystemId);

        var access = await sourceAccess.GetForReaderAsync(campaign, cancellationToken);
        var sections = await books.ListOutlineAsync(systemId, access, cancellationToken);
        var catalogBooks = await catalog.ListByPackAsync(cancellationToken);
        var covers = await catalog.ListCoversAsync(access, cancellationToken);

        return
        [
            .. sections.GroupBy(section => section.Id.BookId)
                .Select(book => ToResponse(
                    [.. book],
                    catalogBooks.GetValueOrDefault((book.Key, book.First().PackId)),
                    covers.TryGetValue(book.Key, out var cover) ? cover : null,
                    query.Locale))
                .OrderBy(book => book.Name, StringComparer.OrdinalIgnoreCase),
        ];
    }

    private static ReadableBookResponse ToResponse(
        IReadOnlyList<BookSectionOutline> sections, CatalogBook? catalogBook, ImageId? cover, string locale)
    {
        var id = sections[0].Id.BookId;
        return new ReadableBookResponse(
            id.Value,
            catalogBook?.NameIn(locale) ?? id.Source,
            sections.Any(section => section.Kind == SourceKind.Book),
            catalogBook?.License,
            catalogBook?.Attribution,
            Chapters(sections, locale),
            cover?.Value);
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
