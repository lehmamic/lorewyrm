using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Queries.ListReadableBooks;

public sealed record ListReadableBooksQuery(CampaignId CampaignId, string Locale = "en")
    : IQuery<IReadOnlyList<ReadableBookResponse>>;
