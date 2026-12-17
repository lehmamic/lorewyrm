using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListCampaignArticles;

public sealed record ListCampaignArticlesQuery(CampaignId CampaignId) : IQuery<IReadOnlyList<ArticleSummaryResponse>>;
