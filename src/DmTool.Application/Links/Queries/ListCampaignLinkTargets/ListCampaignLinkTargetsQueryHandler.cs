using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Characters;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Links.Queries.ListCampaignLinkTargets;

public sealed class ListCampaignLinkTargetsQueryHandler(
    ICampaignRepository campaigns,
    IArticleRepository articles,
    ICharacterRepository characters,
    IStatblockRepository statblocks,
    ArticleScopes scopes,
    CharacterAccess characterAccess,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignLinkTargetsQuery, IReadOnlyList<LinkTargetResponse>>
{
    public async ValueTask<IReadOnlyList<LinkTargetResponse>> Handle(
        ListCampaignLinkTargetsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        var seesSecrets = policy.Can(campaign.Members, CampaignPermission.ViewSecrets);

        return
        [
            .. (await articles.ListByScopeAsync(ArticleScope.OfCampaign(campaign.WorldId, campaign.Id), cancellationToken))
                .Where(article => seesSecrets || article.IsReleased)
                .Select(article => article.ToLinkTarget()),
            .. await WorldArticlesAsync(campaign, cancellationToken),
            .. (await characters.ListByCampaignAsync(campaign.Id, cancellationToken))
                .Where(character => character.Name is not null && characterAccess.CanAccess(character, campaign, policy))
                .Select(character => character.ToLinkTarget()),
            .. seesSecrets
                ? (await statblocks.ListByCampaignAsync(campaign.Id, cancellationToken))
                    .Select(statblock => statblock.ToLinkTarget())
                : [],
        ];
    }

    private async Task<IEnumerable<LinkTargetResponse>> WorldArticlesAsync(
        Campaign campaign, CancellationToken cancellationToken) =>
        await scopes.CanViewWorldAsync(campaign.WorldId, policy, cancellationToken)
            ? (await articles.ListByScopeAsync(ArticleScope.OfWorld(campaign.WorldId), cancellationToken))
                .Select(article => article.ToLinkTarget())
            : [];
}
