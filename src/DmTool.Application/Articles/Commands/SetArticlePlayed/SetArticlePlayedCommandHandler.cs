using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.SetArticlePlayed;

public sealed class SetArticlePlayedCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SetArticlePlayedCommand, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(SetArticlePlayedCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
        var before = article.Played;

        if (command.IsPlayed)
        {
            article.MarkPlayed(clock.GetCurrentInstant());
        }
        else
        {
            article.MarkUnplayed();
        }

        if (article.Played != before)
        {
            await articles.UpdateAsync(article, cancellationToken);
        }

        return await responses.CreateAsync(article, grant, cancellationToken);
    }
}
