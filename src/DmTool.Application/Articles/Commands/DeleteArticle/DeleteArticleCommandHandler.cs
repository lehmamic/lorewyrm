using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.DeleteArticle;

public sealed class DeleteArticleCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<DeleteArticleCommand, ArticleId>
{
    public async ValueTask<ArticleId> Handle(DeleteArticleCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);

        article.Delete(clock.GetCurrentInstant());
        await articles.UpdateAsync(article, cancellationToken);

        return article.Id;
    }
}
