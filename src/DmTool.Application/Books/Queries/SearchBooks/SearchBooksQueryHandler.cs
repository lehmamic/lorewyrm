using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Books.Queries.SearchBooks;

public sealed class SearchBooksQueryHandler(
    ICampaignRepository campaigns,
    IBookContentRepository books,
    BookCatalog catalog,
    ICompendiumSourceAccess sourceAccess,
    IAuthorizationPolicy policy)
    : IQueryHandler<SearchBooksQuery, BookSearchPageResponse>
{
    public async ValueTask<BookSearchPageResponse> Handle(SearchBooksQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadReadableAsync(query.CampaignId, policy, cancellationToken);
        var systemId = BookReading.SystemOf(campaign, query.SystemId);

        var offset = Math.Max(query.Offset, 0);
        var limit = Math.Clamp(query.Limit, 1, SearchBooksQuery.MaxLimit);
        var text = query.Text.Trim();
        BookId? bookId = query.BookId is null ? null : BookCatalog.Parse(query.BookId);
        if (text.Length < SearchBooksQuery.MinTextLength)
        {
            return new BookSearchPageResponse([], 0, offset, false);
        }

        var access = await sourceAccess.GetForReaderAsync(campaign, cancellationToken);
        var page = await books.SearchAsync(
            new BookContentSearch(systemId, access, bookId, text, query.Locale, offset, limit), cancellationToken);
        var catalogBooks = await catalog.ListByPackAsync(cancellationToken);

        return new BookSearchPageResponse(
            [.. page.Sections.Select(section => ToHit(
                section, catalogBooks.GetValueOrDefault((section.Id.BookId, section.PackId)), text, query.Locale))],
            page.TotalCount,
            offset,
            offset + page.Sections.Count < page.TotalCount);
    }

    private static BookSearchHitResponse ToHit(
        BookSection section, CatalogBook? catalogBook, string search, string locale) =>
        new(
            section.Id.BookId.Value,
            catalogBook?.NameIn(locale) ?? section.Id.BookId.Source,
            section.Id.Chapter,
            section.ChapterTitle.Resolve(locale, section.OriginalLanguage).Text,
            section.Id.Section,
            section.Title.Resolve(locale, section.OriginalLanguage).Text,
            section.Page,
            BookPlainText.Snippet(BookPlainText.Of(section.Text.Resolve(locale, section.OriginalLanguage).Text), search));
}
