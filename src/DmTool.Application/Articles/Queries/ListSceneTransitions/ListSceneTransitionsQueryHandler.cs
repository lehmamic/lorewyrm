using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListSceneTransitions;

public sealed class ListSceneTransitionsQueryHandler(
    IArticleRepository articles,
    ICampaignRepository campaigns,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListSceneTransitionsQuery, IReadOnlyList<SceneLinkResponse>>
{
    public async ValueTask<IReadOnlyList<SceneLinkResponse>> Handle(
        ListSceneTransitionsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        if (!policy.Can(campaign.Members, CampaignPermission.ViewSecrets))
        {
            return [];
        }

        var live = (await articles.ListOutlinesByScopeAsync(
                ArticleScope.OfCampaign(campaign.WorldId, campaign.Id), cancellationToken))
            .ToDictionary(article => article.Id);

        return
        [
            .. live.Values.SelectMany(scene => scene.Transitions
                .Where(transition => live.TryGetValue(transition.Target, out var target) && scene.CanLeadTo(target))
                .Select(transition => new SceneLinkResponse(
                    scene.Id.Value, transition.Target.Value, transition.Condition))),
        ];
    }
}
