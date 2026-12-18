using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Queries.ListCampaignBooks;

public sealed record ListCampaignBooksQuery(CampaignId CampaignId, string Locale = "en")
    : IQuery<IReadOnlyList<CampaignBookResponse>>;
