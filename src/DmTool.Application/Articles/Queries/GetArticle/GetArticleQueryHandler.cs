using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Articles.Queries.GetArticle;

public sealed class GetArticleQueryHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetArticleQuery, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(GetArticleQuery query, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(query.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.View, policy, cancellationToken);

        return await article.ToResponseAsync(grant.CanEdit, articles, scopes, policy, cancellationToken);
    }
}
