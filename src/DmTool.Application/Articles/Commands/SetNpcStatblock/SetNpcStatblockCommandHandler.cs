using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.SetNpcStatblock;

public sealed class SetNpcStatblockCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    NpcReferences npcReferences,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SetNpcStatblockCommand, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(SetNpcStatblockCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
        article.EnsureIsNpc();

        var statblock = await npcReferences.ResolveStatblockAsync(
            grant.Campaign!, article, command.Statblock, cancellationToken);
        article.ChangeNpc((article.Npc ?? NpcDetails.Empty).WithStatblock(statblock), clock.GetCurrentInstant());
        await articles.UpdateAsync(article, cancellationToken);

        return await article.ToResponseAsync(grant, articles, scopes, policy, cancellationToken);
    }
}
