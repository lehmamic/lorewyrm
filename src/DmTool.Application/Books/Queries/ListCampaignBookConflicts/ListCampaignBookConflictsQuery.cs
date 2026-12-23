using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Queries.ListCampaignBookConflicts;

public sealed record ListCampaignBookConflictsQuery(CampaignId CampaignId, string Locale = "en")
    : IQuery<IReadOnlyList<BookConflictResponse>>;
