using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Queries.GetBookSection;

public sealed record GetBookSectionQuery(
    CampaignId? CampaignId, string BookId, string ChapterId, string SectionId, string Locale = "en")
    : IQuery<BookSectionResponse?>;
