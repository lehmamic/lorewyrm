using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.RestoreArticle;

public sealed class RestoreArticleCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreArticleCommand, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(RestoreArticleCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);

        await articles.EnsureSourceKeyIsFreeAsync(article, cancellationToken);

        var now = clock.GetCurrentInstant();

        article.Restore(now);
        await DetachFromCycleAsync(article, now, cancellationToken);
        await articles.UpdateAsync(article, cancellationToken);

        return await responses.CreateAsync(article, grant, cancellationToken);
    }

    private async Task DetachFromCycleAsync(Article article, Instant now, CancellationToken cancellationToken)
    {
        if (article.ParentId is not { } parentId)
        {
            return;
        }

        var live = (await articles.ListByScopeAsync(article.Scope, cancellationToken)).ToDictionary(entry => entry.Id);
        live[article.Id] = article;

        if (live.TryGetValue(parentId, out var parent)
            && (parent.Id == article.Id || ArticleSiblings.AncestorsOf(parent, live).Contains(article.Id)))
        {
            article.ChangeParent(null, [], now);
        }
    }
}
