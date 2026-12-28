using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListWorldArticles;

public sealed class ListWorldArticlesQueryHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListWorldArticlesQuery, IReadOnlyList<ArticleSummaryResponse>>
{
    public async ValueTask<IReadOnlyList<ArticleSummaryResponse>> Handle(
        ListWorldArticlesQuery query, CancellationToken cancellationToken)
    {
        var grant = await scopes.AuthorizeAsync(query.WorldId, null, ArticleAccessLevel.View, policy, cancellationToken);

        var live = await articles.ListByScopeAsync(grant.Scope, cancellationToken);

        return grant.SeesOnlyPublished ? live.ToPublishedSummaries(policy) : live.ToSummaries(policy, campaign: null);
    }
}
