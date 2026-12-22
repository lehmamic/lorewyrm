using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Links.Queries.ListWorldLinkTargets;

public sealed class ListWorldLinkTargetsQueryHandler(
    IArticleRepository articles, ArticleScopes scopes, IAuthorizationPolicy policy)
    : IQueryHandler<ListWorldLinkTargetsQuery, IReadOnlyList<LinkTargetResponse>>
{
    public async ValueTask<IReadOnlyList<LinkTargetResponse>> Handle(
        ListWorldLinkTargetsQuery query, CancellationToken cancellationToken)
    {
        var grant = await scopes.AuthorizeAsync(query.WorldId, null, ArticleAccessLevel.View, policy, cancellationToken);

        return
        [
            .. (await articles.ListByScopeAsync(grant.Scope, cancellationToken))
                .Where(article => !grant.SeesOnlyPublished || article.IsPublished)
                .Select(article => article.ToLinkTarget()),
        ];
    }
}
