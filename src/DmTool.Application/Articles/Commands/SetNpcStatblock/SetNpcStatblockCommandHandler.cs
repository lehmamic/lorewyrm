using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Sessions;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.SetNpcStatblock;

public sealed class SetNpcStatblockCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    NpcReferences npcReferences,
    NpcFightMaximums fightMaximums,
    ArticleResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SetNpcStatblockCommand, ArticleResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<ArticleResponse> Handle(SetNpcStatblockCommand command, CancellationToken cancellationToken)
    {
        // Changes of the vitals save the article too. Only the stat block is applied again, so nothing else is lost.
        for (var attempt = 0; ; attempt++)
        {
            var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
            var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
            article.EnsureIsNpc();

            var (statblock, keepsSource) = await npcReferences.ResolveStatblockAsync(
                grant.Campaign!, article, command.Statblock, cancellationToken);
            var before = article.Npc?.Statblock?.Value;
            article.ChangeNpc(
                (article.Npc ?? NpcDetails.Empty).WithStatblock(statblock), clock.GetCurrentInstant(), keepsSource);

            try
            {
                await articles.UpdateAsync(article, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
                continue;
            }

            await fightMaximums.RefreshAsync(article, before);

            return await responses.CreateAsync(article, grant, cancellationToken);
        }
    }
}
