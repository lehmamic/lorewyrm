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
        var (references, transitions, role) = await article.VisibleLinksAsync(grant, articles, scopes, policy, cancellationToken);
        var response = article.ToResponse(references, transitions, article.RevealNpc(grant, policy), grant.CanEdit);

        return grant.SeesOnlyReleased
            ? response with
            {
                Role = role,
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

    public static async Task<IReadOnlyDictionary<ArticleId, Article>> VisibleTargetsAsync(
        this IArticleRepository articles,
        IReadOnlyCollection<ArticleId> ids,
        ArticleScope scope,
        bool seesOnlyReleased,
        ArticleScopes scopes,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var targets = (await articles.ListByIdsAsync(ids, cancellationToken))
            .Where(target => !target.IsDeleted && scope.CanReference(target.Scope))
            .Where(target => !seesOnlyReleased || !target.Scope.IsCampaign || target.IsReleased)
            .ToList();

        var worldVisible = !scope.IsCampaign
                           || targets.TrueForAll(target => target.Scope.IsCampaign)
                           || await scopes.CanViewWorldAsync(scope.WorldId, policy, cancellationToken);

        return targets
            .Where(target => worldVisible || target.Scope.IsCampaign)
            .ToDictionary(target => target.Id);
    }

    public static string? VisibleRole(
        this Article article, IReadOnlyDictionary<ArticleId, Article> visibleTargets, bool seesOnlyReleased) =>
        !seesOnlyReleased || article.RoleSource is not { } source || visibleTargets.ContainsKey(source)
            ? article.Role
            : null;

    private static async Task<(IReadOnlyList<ArticleReferenceResponse> References, IReadOnlyList<SceneTransitionResponse> Transitions, string? Role)> VisibleLinksAsync(
        this Article article,
        ArticleScopeGrant grant,
        IArticleRepository articles,
        ArticleScopes scopes,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var ids = article.References.Select(reference => reference.Target)
            .Concat(article.Transitions.Select(transition => transition.Target))
            .Concat(article.RoleSource is { } source ? [source] : [])
            .ToHashSet();

        if (ids.Count == 0)
        {
            return ([], [], article.Role);
        }

        var targets = await articles.VisibleTargetsAsync(
            ids, article.Scope, grant.SeesOnlyReleased, scopes, policy, cancellationToken);

        var references = article.References
            .Where(reference => targets.ContainsKey(reference.Target))
            .Select(reference => new ArticleReferenceResponse(
                reference.Field,
                grant.SeesOnlyReleased
                    ? targets[reference.Target].ToSummary() with { SourceKey = null, ParentId = null }
                    : targets[reference.Target].ToSummary()))
            .ToList();

        var transitions = article.Transitions
            .Where(transition => targets.TryGetValue(transition.Target, out var target) && article.CanLeadTo(target))
            .Select(transition => new SceneTransitionResponse(targets[transition.Target].ToSummary(), transition.Condition))
            .ToList();

        return (references, transitions, article.VisibleRole(targets, grant.SeesOnlyReleased));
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
