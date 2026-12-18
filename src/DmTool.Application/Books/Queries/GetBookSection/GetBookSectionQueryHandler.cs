using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Books.Queries.GetBookSection;

public sealed class GetBookSectionQueryHandler(
    ICampaignRepository campaigns,
    IBookContentRepository books,
    ICompendiumSourceAccess sourceAccess,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetBookSectionQuery, BookSectionResponse?>
{
    public async ValueTask<BookSectionResponse?> Handle(GetBookSectionQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        if (!BookSectionId.TryFrom($"{query.BookId}:{query.ChapterId}:{query.SectionId}", out var id)
            || id.BookId.SystemId != campaign.RuleSystemId)
        {
            return null;
        }

        var access = await sourceAccess.GetForAsync(campaign, includeOwnBooks: false, cancellationToken);
        var section = await books.FindAsync(id, cancellationToken);
        if (section?.IsOpen(access) != true)
        {
            return null;
        }

        var outline = (await books.ListOutlineAsync(campaign.RuleSystemId, access, cancellationToken))
            .Where(candidate => candidate.Id.BookId == id.BookId)
            .OrderBy(candidate => candidate.Position)
            .ToArray();
        var index = Array.FindIndex(outline, candidate => candidate.Id == id);
        var text = section.Text.Resolve(query.Locale, section.OriginalLanguage);

        return new BookSectionResponse(
            id.BookId.Value,
            id.Chapter,
            id.Section,
            section.ChapterTitle.Resolve(query.Locale, section.OriginalLanguage).Text,
            section.Title.Resolve(query.Locale, section.OriginalLanguage).Text,
            text.Text,
            text.Language,
            section.Page,
            [.. section.Images.Select(image => new BookSectionImageResponse(image.File, image.ImageId.Value))],
            Link(outline.ElementAtOrDefault(index - 1), query.Locale),
            Link(index < 0 ? null : outline.ElementAtOrDefault(index + 1), query.Locale));
    }

    private static BookSectionLinkResponse? Link(BookSectionOutline? section, string locale) =>
        section is null
            ? null
            : new BookSectionLinkResponse(
                section.Id.Chapter, section.Id.Section, section.Title.Resolve(locale, section.OriginalLanguage).Text);
}
