using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

internal static class ArticleTargets
{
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
}
