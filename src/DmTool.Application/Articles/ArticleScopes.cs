using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Application.Worlds;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Articles;

public sealed class ArticleScopes(IWorldRepository worlds, ICampaignRepository campaigns)
{
    public Task<ArticleScopeGrant> AuthorizeAsync(
        WorldId? worldId,
        CampaignId? campaignId,
        ArticleAccessLevel level,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken) =>
        (worldId, campaignId) switch
        {
            ({ } world, null) => AuthorizeWorldAsync(world, level, policy, cancellationToken),
            (null, { } campaign) => AuthorizeCampaignAsync(campaign, level, policy, cancellationToken),
            _ => throw new InvalidInputException("An article belongs either to a world or to a campaign."),
        };

    public Task<ArticleScopeGrant> AuthorizeAsync(
        ArticleScope scope, ArticleAccessLevel level, IAuthorizationPolicy policy, CancellationToken cancellationToken) =>
        scope.CampaignId is { } campaignId
            ? AuthorizeCampaignAsync(campaignId, level, policy, cancellationToken)
            : AuthorizeWorldAsync(scope.WorldId, level, policy, cancellationToken);

    public async Task<ArticleScopeGrant> AuthorizeReadAsync(
        Article article, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        if (article is not { IsReleased: true, Scope.CampaignId: { } campaignId })
        {
            return await AuthorizeAsync(article.Scope, ArticleAccessLevel.View, policy, cancellationToken);
        }

        var campaign = await campaigns.LoadLiveAsync(campaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        return new ArticleScopeGrant(
            article.Scope,
            policy.Can(campaign.Members, CampaignPermission.EditContent),
            campaign,
            SeesOnlyReleased: !policy.Can(campaign.Members, CampaignPermission.ViewSecrets));
    }

    public async Task<bool> CanViewWorldAsync(
        WorldId worldId, IAuthorizationPolicy policy, CancellationToken cancellationToken) =>
        await worlds.FindByIdAsync(worldId, cancellationToken) is { IsDeleted: false } world
        && policy.Can(world.Members, WorldPermission.View);

    private async Task<ArticleScopeGrant> AuthorizeWorldAsync(
        WorldId worldId, ArticleAccessLevel level, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(worldId, cancellationToken);
        policy.EnsureCan(
            world.Members,
            level == ArticleAccessLevel.Edit ? WorldPermission.EditContent : WorldPermission.View);

        return new ArticleScopeGrant(
            ArticleScope.OfWorld(world.Id), policy.Can(world.Members, WorldPermission.EditContent));
    }

    private async Task<ArticleScopeGrant> AuthorizeCampaignAsync(
        CampaignId campaignId,
        ArticleAccessLevel level,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(campaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        if (!policy.Can(campaign.Members, CampaignPermission.ViewSecrets))
        {
            throw new ResourceNotFoundException("article");
        }

        if (level == ArticleAccessLevel.Edit)
        {
            policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);
        }

        return new ArticleScopeGrant(
            ArticleScope.OfCampaign(campaign.WorldId, campaign.Id),
            policy.Can(campaign.Members, CampaignPermission.EditContent),
            campaign);
    }
}
