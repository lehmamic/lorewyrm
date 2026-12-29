using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListArticlesByIds;

public sealed class ListArticlesByIdsQueryHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListArticlesByIdsQuery, IReadOnlyList<ArticleResponse>>
{
    public async ValueTask<IReadOnlyList<ArticleResponse>> Handle(
        ListArticlesByIdsQuery query, CancellationToken cancellationToken)
    {
        var found = new List<ArticleResponse>();

        foreach (var article in await articles.ListByIdsAsync(query.ArticleIds, cancellationToken))
        {
            if (article.IsDeleted)
            {
                continue;
            }

            try
            {
                var grant = await scopes.AuthorizeReadAsync(article, policy, cancellationToken);
                found.Add(await responses.CreateAsync(article, grant, cancellationToken));
            }
            catch (ResourceNotFoundException)
            {
                // Who may not read an article does not learn that it exists.
            }
        }

        return found;
    }
}
