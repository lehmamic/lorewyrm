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
        var grant = article.Scope.CampaignId is { } campaignId
            ? await ViewCampaignAsync(campaignId, policy, cancellationToken)
            : await AuthorizeWorldAsync(article.Scope.WorldId, ArticleAccessLevel.View, policy, cancellationToken);

        return grant.SeesOnlyPublished && !article.IsPublished
            ? throw new ResourceNotFoundException("article")
            : grant;
    }

    public async Task<ArticleVisibility> VisibilityAsync(
        ArticleScope scope, IAuthorizationPolicy policy, CancellationToken cancellationToken) =>
        new(
            scope,
            await VisibilityInCampaignAsync(scope.CampaignId, policy, cancellationToken),
            await VisibilityInWorldAsync(scope.WorldId, policy, cancellationToken));

    // What every player of the campaign may open.
    public async Task<ArticleVisibility> GroupVisibilityAsync(Campaign campaign, CancellationToken cancellationToken) =>
        new(
            ArticleScope.OfCampaign(campaign.WorldId, campaign.Id),
            ArticleVisibilityLevel.Published,
            await worlds.FindByIdAsync(campaign.WorldId, cancellationToken) is { IsDeleted: false } world
            && campaign.Members.Players.All(player => world.Members.Allows(player, WorldPermission.View))
                ? ArticleVisibilityLevel.Published
                : ArticleVisibilityLevel.None);

    private async Task<ArticleVisibilityLevel> VisibilityInCampaignAsync(
        CampaignId? campaignId, IAuthorizationPolicy policy, CancellationToken cancellationToken) =>
        campaignId is not { } id
        || await campaigns.FindByIdAsync(id, cancellationToken) is not { IsDeleted: false } campaign
        || !policy.Can(campaign.Members, CampaignPermission.View) ? ArticleVisibilityLevel.None
        : policy.Can(campaign.Members, CampaignPermission.ViewSecrets) ? ArticleVisibilityLevel.All
        : ArticleVisibilityLevel.Published;

    private async Task<ArticleVisibilityLevel> VisibilityInWorldAsync(
        WorldId worldId, IAuthorizationPolicy policy, CancellationToken cancellationToken) =>
        await worlds.FindByIdAsync(worldId, cancellationToken) is not { IsDeleted: false } world
        || !policy.Can(world.Members, WorldPermission.View) ? ArticleVisibilityLevel.None
        : policy.Can(world.Members, WorldPermission.EditContent) ? ArticleVisibilityLevel.All
        : ArticleVisibilityLevel.Published;

    private async Task<ArticleScopeGrant> AuthorizeWorldAsync(
        WorldId worldId, ArticleAccessLevel level, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(worldId, cancellationToken);
        policy.EnsureCan(
            world.Members,
            level == ArticleAccessLevel.Edit ? WorldPermission.EditContent : WorldPermission.View);

        var canEdit = policy.Can(world.Members, WorldPermission.EditContent);

        return new ArticleScopeGrant(ArticleScope.OfWorld(world.Id), canEdit, SeesOnlyPublished: !canEdit);
    }

    private async Task<ArticleScopeGrant> AuthorizeCampaignAsync(
        CampaignId campaignId,
        ArticleAccessLevel level,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var grant = await ViewCampaignAsync(campaignId, policy, cancellationToken);

        if (grant.SeesOnlyPublished)
        {
            throw new ResourceNotFoundException("article");
        }

        if (level == ArticleAccessLevel.Edit)
        {
            policy.EnsureCan(grant.Campaign!.Members, CampaignPermission.EditContent);
        }

        return grant;
    }

    private async Task<ArticleScopeGrant> ViewCampaignAsync(
        CampaignId campaignId, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(campaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        return new ArticleScopeGrant(
            ArticleScope.OfCampaign(campaign.WorldId, campaign.Id),
            policy.Can(campaign.Members, CampaignPermission.EditContent),
            campaign,
            SeesOnlyPublished: !policy.Can(campaign.Members, CampaignPermission.ViewSecrets));
    }
}
