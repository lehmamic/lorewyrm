using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.ChangeNpcLoot;

public sealed class ChangeNpcLootCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    LootReferences loot,
    ArticleResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeNpcLootCommand, ArticleResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<ArticleResponse> Handle(ChangeNpcLootCommand command, CancellationToken cancellationToken)
    {
        if (command.Add.Concat(command.Remove).Any(item => item.Carriers is not (null or 0)))
        {
            throw new InvalidInputException("The loot of an NPC has no carriers. Leave carriers out.");
        }

        for (var attempt = 0; ; attempt++)
        {
            var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
            var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
            article.EnsureIsNpc();

            var change = await loot.ResolveChangeAsync(
                grant.Campaign!, command.Add, command.Remove, (NpcDetails.LootMaxCount, "An NPC"), cancellationToken);
            var npc = article.Npc ?? NpcDetails.Empty;
            article.ChangeNpc(
                npc.WithChangedLoot(change.Removed, change.Added, change.CurrentId),
                clock.GetCurrentInstant(),
                keepsStatblockSource: true);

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
}
