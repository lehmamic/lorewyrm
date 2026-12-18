using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

internal static class ArticleResponses
{
    public static async Task<ArticleResponse> ToResponseAsync(
        this Article article,
        bool viewerCanEdit,
        IArticleRepository articles,
        ArticleScopes scopes,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        if (article.References.Count == 0 && article.Transitions.Count == 0)
        {
            return article.ToResponse([], [], viewerCanEdit);
        }

        var ids = article.References.Select(reference => reference.Target)
            .Concat(article.Transitions.Select(transition => transition.Target))
            .ToHashSet();
        var targets = (await articles.ListByIdsAsync(ids, cancellationToken))
            .Where(target => !target.IsDeleted && article.Scope.CanReference(target.Scope))
            .ToDictionary(target => target.Id);

        var worldVisible = !article.Scope.IsCampaign
                           || !targets.Values.Any(target => !target.Scope.IsCampaign)
                           || await scopes.CanViewWorldAsync(article.Scope.WorldId, policy, cancellationToken);

        var references = article.References
            .Where(reference => targets.TryGetValue(reference.Target, out var target)
                                && (worldVisible || target.Scope.IsCampaign))
            .Select(reference => new ArticleReferenceResponse(reference.Field, targets[reference.Target].ToSummary()))
            .ToList();

        var transitions = article.Transitions
            .Where(transition => targets.TryGetValue(transition.Target, out var target) && article.CanLeadTo(target))
            .Select(transition => new SceneTransitionResponse(targets[transition.Target].ToSummary(), transition.Condition))
            .ToList();

        return article.ToResponse(references, transitions, viewerCanEdit);
    }

    public static IReadOnlyList<ArticleSummaryResponse> ToSummaries(this IEnumerable<Article> articles) =>
        [.. articles.OrderBy(article => article.Name, StringComparer.CurrentCultureIgnoreCase).Select(article => article.ToSummary())];
}
