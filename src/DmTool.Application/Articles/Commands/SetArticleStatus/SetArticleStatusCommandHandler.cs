using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.SetArticleStatus;

public sealed class SetArticleStatusCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SetArticleStatusCommand, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(SetArticleStatusCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);

        if (article.IsPublished || !command.OnlyIfPublished)
        {
            article.ChangeStatus(command.Status, clock.GetCurrentInstant());
            await articles.UpdateAsync(article, cancellationToken);
        }

        return await responses.CreateAsync(article, grant, cancellationToken);
    }
}
