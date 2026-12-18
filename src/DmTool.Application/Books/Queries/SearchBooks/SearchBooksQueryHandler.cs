using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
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
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var offset = Math.Max(query.Offset, 0);
        var limit = Math.Clamp(query.Limit, 1, SearchBooksQuery.MaxLimit);
        var text = query.Text.Trim();
        BookId? bookId = query.BookId is null ? null : BookCatalog.Parse(query.BookId);
        if (text.Length < SearchBooksQuery.MinTextLength)
        {
            return new BookSearchPageResponse([], 0, offset, false);
        }

        var access = await sourceAccess.GetForAsync(campaign, includeOwnBooks: false, cancellationToken);
        var page = await books.SearchAsync(
            new BookContentSearch(campaign.RuleSystemId, access, bookId, text, query.Locale, offset, limit), cancellationToken);
        var names = (await catalog.ListWithOpenSourcesAsync(cancellationToken))
            .ToDictionary(book => book.Id, book => book.NameIn(query.Locale));

        return new BookSearchPageResponse(
            [.. page.Sections.Select(section => ToHit(section, names, text, query.Locale))],
            page.TotalCount,
            offset,
            offset + page.Sections.Count < page.TotalCount);
    }

    private static BookSearchHitResponse ToHit(
        BookSection section, IReadOnlyDictionary<BookId, string> names, string search, string locale) =>
        new(
            section.Id.BookId.Value,
            names.GetValueOrDefault(section.Id.BookId, section.Id.BookId.Source),
            section.Id.Chapter,
            section.ChapterTitle.Resolve(locale, section.OriginalLanguage).Text,
            section.Id.Section,
            section.Title.Resolve(locale, section.OriginalLanguage).Text,
            section.Page,
            BookPlainText.Snippet(BookPlainText.Of(section.Text.Resolve(locale, section.OriginalLanguage).Text), search));
}
