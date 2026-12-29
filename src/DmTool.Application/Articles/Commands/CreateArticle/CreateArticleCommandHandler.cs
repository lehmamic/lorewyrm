using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.CreateArticle;

public sealed class CreateArticleCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleDetails details,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CreateArticleCommand, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(CreateArticleCommand command, CancellationToken cancellationToken)
    {
        var grant = await scopes.AuthorizeAsync(
            command.WorldId, command.CampaignId, ArticleAccessLevel.Edit, policy, cancellationToken);
        var parent = command.ParentId is { } parentId
            ? await articles.LoadLiveAsync(parentId, cancellationToken)
            : null;

        var now = clock.GetCurrentInstant();
        var article = Article.Create(
            grant.Scope,
            command.Name,
            command.Category,
            parent,
            command.Summary,
            now,
            command.SourceKey,
            command.Content);

        if (command.Details is { } given)
        {
            await details.ApplyAsync(article, grant, given, now, cancellationToken);
        }

        await articles.EnsureSourceKeyIsFreeAsync(article, cancellationToken);
        await articles.AddAsync(article, cancellationToken);

        return await article.ToResponseAsync(grant, articles, scopes, policy, cancellationToken);
    }
}
