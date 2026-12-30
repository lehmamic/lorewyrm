using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListCampaignArticles;

public sealed class ListCampaignArticlesQueryHandler(
    IArticleRepository articles,
    ICampaignRepository campaigns,
    ArticleResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignArticlesQuery, IReadOnlyList<ArticleSummaryResponse>>
{
    public async ValueTask<IReadOnlyList<ArticleSummaryResponse>> Handle(
        ListCampaignArticlesQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var live = await articles.ListOutlinesByScopeAsync(
            ArticleScope.OfCampaign(campaign.WorldId, campaign.Id), cancellationToken);

        return policy.Can(campaign.Members, CampaignPermission.ViewSecrets)
            ? await responses.SummariesAsync(live, campaign, cancellationToken)
            : await responses.PublishedSummariesAsync(live, cancellationToken);
    }
}
