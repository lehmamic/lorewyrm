using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.AssignArticleLanguage;

public sealed class AssignArticleLanguageCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<AssignArticleLanguageCommand, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(AssignArticleLanguageCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);

        article.AssignLanguage(
            ContentLanguage.Of(command.From), ContentLanguage.Of(command.To), clock.GetCurrentInstant());
        await articles.UpdateAsync(article, cancellationToken);

        return await responses.CreateAsync(article, grant, cancellationToken);
    }
}
