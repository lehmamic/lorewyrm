using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

internal static class ArticleResponses
{
    public static async Task<ArticleResponse> ToResponseAsync(
        this Article article,
        ArticleScopeGrant grant,
        IArticleRepository articles,
        ArticleScopes scopes,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var references = await article.VisibleReferencesAsync(grant, articles, scopes, policy, cancellationToken);
        var response = article.ToResponse(references, article.RevealNpc(grant, policy), grant.CanEdit);

        return grant.SeesOnlyReleased
            ? response with
            {
                SourceKey = null,
                ParentId = await article.ReleasedParentIdAsync(articles, cancellationToken),
            }
            : response;
    }

    public static IReadOnlyList<ArticleSummaryResponse> ToSummaries(this IEnumerable<Article> articles) =>
        [.. articles.OrderBy(article => article.Name, StringComparer.CurrentCultureIgnoreCase).Select(article => article.ToSummary())];

    public static IReadOnlyList<ArticleSummaryResponse> ToReleasedSummaries(this IEnumerable<Article> articles)
    {
        var released = articles.Where(article => article.IsReleased).ToList();
        var ids = released.Select(article => article.Id.Value).ToHashSet();

        return
        [
            .. released.ToSummaries().Select(summary => summary with
            {
                SourceKey = null,
                ParentId = summary.ParentId is { } parentId && ids.Contains(parentId) ? parentId : null,
            }),
        ];
    }

    private static async Task<IReadOnlyList<ArticleReferenceResponse>> VisibleReferencesAsync(
        this Article article,
        ArticleScopeGrant grant,
        IArticleRepository articles,
        ArticleScopes scopes,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        if (article.References.Count == 0)
        {
            return [];
        }

        var targets = (await articles.ListByIdsAsync([.. article.References.Select(reference => reference.Target)], cancellationToken))
            .Where(target => !target.IsDeleted && article.Scope.CanReference(target.Scope))
            .Where(target => !grant.SeesOnlyReleased || !target.Scope.IsCampaign || target.IsReleased)
            .ToDictionary(target => target.Id);

        var worldVisible = !article.Scope.IsCampaign
                           || !targets.Values.Any(target => !target.Scope.IsCampaign)
                           || await scopes.CanViewWorldAsync(article.Scope.WorldId, policy, cancellationToken);

        return
        [
            .. article.References
                .Where(reference => targets.TryGetValue(reference.Target, out var target)
                                    && (worldVisible || target.Scope.IsCampaign))
                .Select(reference => new ArticleReferenceResponse(
                    reference.Field,
                    grant.SeesOnlyReleased
                        ? targets[reference.Target].ToSummary() with { SourceKey = null, ParentId = null }
                        : targets[reference.Target].ToSummary())),
        ];
    }

    private static NpcDetailsResponse? RevealNpc(this Article article, ArticleScopeGrant grant, IAuthorizationPolicy policy)
    {
        if (!article.IsNpc || grant.Campaign is not { } campaign)
        {
            return null;
        }

        var npc = article.Npc ?? NpcDetails.Empty;

        return new NpcDetailsResponse(
            npc.Appearance,
            npc.Background,
            npc.Motivation,
            npc.Relationships,
            npc.Rumours,
            npc.Secret is { } secret ? policy.Reveal(secret, campaign.Members) : null,
            npc.Statblock is { } statblock ? policy.Reveal(statblock, campaign.Members)?.ToResponse() : null,
            policy.Reveal(npc.Loot, campaign.Members)?.Select(item => item.ToResponse()).ToList());
    }

    private static async Task<Guid?> ReleasedParentIdAsync(
        this Article article, IArticleRepository articles, CancellationToken cancellationToken) =>
        article.ParentId is { } parentId
        && await articles.FindByIdAsync(parentId, cancellationToken) is { IsDeleted: false, IsReleased: true } parent
            ? parent.Id.Value
            : null;
}
