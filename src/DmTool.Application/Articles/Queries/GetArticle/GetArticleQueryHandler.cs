using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.GetArticle;

public sealed class GetArticleQueryHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetArticleQuery, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(GetArticleQuery query, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(query.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeReadAsync(article, policy, cancellationToken);

        return await responses.CreateAsync(
            article, grant, cancellationToken, query.Language is { } code ? ContentLanguage.Of(code) : null);
    }
}
