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
    IAuthorizationPolicy policy,
    ReaderLanguage readers)
    : IQueryHandler<ListCampaignLinkTargetsQuery, IReadOnlyList<LinkTargetResponse>>
{
    public async ValueTask<IReadOnlyList<LinkTargetResponse>> Handle(
        ListCampaignLinkTargetsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        var seesSecrets = policy.Can(campaign.Members, CampaignPermission.ViewSecrets);

        var scope = ArticleScope.OfCampaign(campaign.WorldId, campaign.Id);
        var visibility = await scopes.VisibilityAsync(scope, policy, cancellationToken);
        var found = (await articles.ListOutlinesByScopeAsync(scope, cancellationToken))
            .Concat(await articles.ListOutlinesByScopeAsync(ArticleScope.OfWorld(campaign.WorldId), cancellationToken))
            .Where(visibility.CanSee);

        var reader = await readers.GetAsync(cancellationToken);

        if (query.AsPlayers)
        {
            var group = await scopes.GroupVisibilityAsync(campaign, cancellationToken);
            return [.. found.Where(group.CanSee).Select(article => article.ToLinkTarget(reader))];
        }

        return
        [
            .. found.Select(article => article.ToLinkTarget(reader)),
            .. (await characters.ListOutlinesByCampaignAsync(campaign.Id, cancellationToken))
                .Where(character => character.Name is not null && characterAccess.CanRead(character, campaign, policy))
                .Select(character => character.ToLinkTarget()),
            .. seesSecrets
                ? (await statblocks.ListByCampaignAsync(campaign.Id, cancellationToken))
                    .Select(statblock => statblock.ToLinkTarget())
                : [],
        ];
    }
}
