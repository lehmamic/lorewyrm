using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.SetArticleNpc;

public sealed class SetArticleNpcCommandHandler(
    IArticleRepository articles, ArticleScopes scopes, ArticleResponses responses,
    IAuthorizationPolicy policy, IClock clock)
    : ICommandHandler<SetArticleNpcCommand, ArticleResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<ArticleResponse> Handle(SetArticleNpcCommand command, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
            var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);

            if (command.IsAssigned)
            {
                article.AssignNpc(await LoadNpcAsync(article.Scope, command.NpcId, cancellationToken), clock.GetCurrentInstant());
            }
            else
            {
                article.UnassignNpc(command.NpcId, clock.GetCurrentInstant());
            }

            try
            {
                await articles.UpdateAsync(article, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
                continue;
            }

            return await responses.CreateAsync(article, grant, cancellationToken);
        }
    }

    private async Task<Article> LoadNpcAsync(ArticleScope scope, ArticleId id, CancellationToken cancellationToken) =>
        await articles.FindByIdAsync(id, cancellationToken) is { IsDeleted: false, IsNpc: true } npc && npc.Scope == scope
            ? npc
            : throw new ReferenceNotFoundException("The NPC does not exist in this campaign.");
}
