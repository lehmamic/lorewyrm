using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using Mediator;

namespace DmTool.Application.Articles.Queries.GetNpcCompanion;

public sealed class GetNpcCompanionQueryHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetNpcCompanionQuery, CharacterResponse?>
{
    public async ValueTask<CharacterResponse?> Handle(GetNpcCompanionQuery query, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(query.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeReadAsync(article, policy, cancellationToken);

        return await characters.FindCompanionAsync(article, cancellationToken) is { } companion
               && access.CanAccess(companion, grant.Campaign, policy)
            ? await responses.CreateAsync(companion, cancellationToken)
            : null;
    }
}
