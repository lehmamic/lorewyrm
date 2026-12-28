using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;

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
        var (playedAt, isPlayed) = article.RevealPlayed(policy, grant.SeesOnlyPublished ? null : grant.Campaign);
        var response = article.ToResponse(
            references, transitions, article.RevealNpc(grant, policy), grant.CanEdit, playedAt, isPlayed);

        return grant.SeesOnlyPublished
            ? response with
            {
                Role = role,
                SourceKey = null,
                ParentId = await article.PublishedParentIdAsync(articles, cancellationToken),
            }
            : response;
    }

    public static IReadOnlyList<ArticleSummaryResponse> ToSummaries(
        this IEnumerable<Article> articles, IAuthorizationPolicy policy, Campaign? campaign) =>
    [
        .. articles.OrderBy(article => article.Name, StringComparer.CurrentCultureIgnoreCase)
            .Select(article => article.ToSummary(policy, campaign)),
    ];

    public static IReadOnlyList<ArticleSummaryResponse> ToPublishedSummaries(
        this IEnumerable<Article> articles, IAuthorizationPolicy policy)
    {
        var published = articles.Where(article => article.IsPublished).ToList();
        var ids = published.Select(article => article.Id.Value).ToHashSet();

        return
        [
            .. published.ToSummaries(policy, campaign: null).Select(summary => summary with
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
        ArticleScopes scopes,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return new Dictionary<ArticleId, Article>();
        }

        var visibility = await scopes.VisibilityAsync(scope, policy, cancellationToken);

        return (await articles.ListByIdsAsync(ids, cancellationToken))
            .Where(visibility.CanSee)
            .ToDictionary(target => target.Id);
    }

    public static string? VisibleRole(
        this Article article, IReadOnlyDictionary<ArticleId, Article> visibleTargets, bool seesOnlyPublished) =>
        !seesOnlyPublished || article.RoleSource is not { } source || visibleTargets.ContainsKey(source)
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

        var targets = await articles.VisibleTargetsAsync(
            ids, article.Scope, scopes, policy, cancellationToken);

        var campaign = grant.SeesOnlyPublished ? null : grant.Campaign;

        var references = article.References
            .Where(reference => targets.ContainsKey(reference.Target))
            .Select(reference => new ArticleReferenceResponse(
                reference.Field,
                grant.SeesOnlyPublished
                    ? targets[reference.Target].ToSummary(policy, campaign) with { SourceKey = null, ParentId = null }
                    : targets[reference.Target].ToSummary(policy, campaign)))
            .ToList();

        var transitions = article.Transitions
            .Where(_ => !grant.SeesOnlyPublished)
            .Where(transition => targets.TryGetValue(transition.Target, out var target) && article.CanLeadTo(target))
            .Select(transition => new SceneTransitionResponse(
                targets[transition.Target].ToSummary(policy, campaign), transition.Condition))
            .ToList();

        return (references, transitions, article.VisibleRole(targets, grant.SeesOnlyPublished));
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
            RevealText(npc.Motivation),
            RevealText(npc.Relationships),
            RevealText(npc.Rumours),
            RevealText(npc.Secret),
            npc.Statblock is { } statblock ? policy.Reveal(statblock, campaign.Members)?.ToResponse() : null,
            policy.Reveal(npc.Loot, campaign.Members)?.Select(item => item.ToResponse()).ToList(),
            policy.Reveal(article.Vitals ?? new(NpcVitals.None), campaign.Members)?.ToResponse());

        string? RevealText(GameMasterSecret<string>? text) =>
            text is { } secret ? policy.Reveal(secret, campaign.Members) : null;
    }

    private static async Task<Guid?> PublishedParentIdAsync(
        this Article article, IArticleRepository articles, CancellationToken cancellationToken) =>
        article.ParentId is { } parentId
        && await articles.FindByIdAsync(parentId, cancellationToken) is { IsDeleted: false, IsPublished: true } parent
            ? parent.Id.Value
            : null;
}
