using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.SetArticleRelease;

public sealed class SetArticleReleaseCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SetArticleReleaseCommand, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(SetArticleReleaseCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
        var now = clock.GetCurrentInstant();

        if (command.IsReleased)
        {
            article.Release(now);
        }
        else
        {
            article.Withdraw(now);
        }

        await articles.UpdateAsync(article, cancellationToken);

        return await article.ToResponseAsync(grant, articles, scopes, policy, cancellationToken);
    }
}
