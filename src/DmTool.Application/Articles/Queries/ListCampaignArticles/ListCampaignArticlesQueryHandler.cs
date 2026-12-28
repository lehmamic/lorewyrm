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
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignArticlesQuery, IReadOnlyList<ArticleSummaryResponse>>
{
    public async ValueTask<IReadOnlyList<ArticleSummaryResponse>> Handle(
        ListCampaignArticlesQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var live = await articles.ListByScopeAsync(
            ArticleScope.OfCampaign(campaign.WorldId, campaign.Id), cancellationToken);

        return policy.Can(campaign.Members, CampaignPermission.ViewSecrets)
            ? live.ToSummaries(policy, campaign)
            : live.ToPublishedSummaries(policy);
    }
}
