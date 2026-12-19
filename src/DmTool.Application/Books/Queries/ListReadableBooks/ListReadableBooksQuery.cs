using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Queries.ListReadableBooks;

public sealed record ListReadableBooksQuery(CampaignId? CampaignId, string Locale = "en", string? SystemId = null)
    : IQuery<IReadOnlyList<ReadableBookResponse>>;
