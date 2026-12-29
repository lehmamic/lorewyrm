using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.Sessions;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.UpdateArticle;

public sealed class UpdateArticleCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleDetails details,
    NpcReferences npcReferences,
    NpcFightMaximums fightMaximums,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<UpdateArticleCommand, ArticleResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<ArticleResponse> Handle(UpdateArticleCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var editedAt = article.UpdatedAt;

        for (var attempt = 0; ; attempt++)
        {
            var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
            var before = article.Npc?.Statblock?.Value;
            await ApplyAsync(article, grant, command, cancellationToken);

            try
            {
                await articles.UpdateAsync(article, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
                article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);

                // Vitals and played marks leave UpdatedAt as it is. Somebody else's edit is never overwritten.
                if (article.UpdatedAt != editedAt)
                {
                    throw;
                }

                continue;
            }

            await fightMaximums.RefreshAsync(article, before);

            return await article.ToResponseAsync(grant, articles, scopes, policy, cancellationToken);
        }
    }

    private async Task ApplyAsync(
        Article article, ArticleScopeGrant grant, UpdateArticleCommand command, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();

        if (command.Category != article.Category)
        {
            await npcReferences.EnsureCanStopBeingNpcAsync(article, cancellationToken);
        }

        article.Update(command.Name, command.Category, command.Status, command.Summary, command.Content, now);
        await ChangeParentAsync(article, command.ParentId, now, cancellationToken);
        await details.ApplyAsync(
            article,
            grant,
            new ArticleDetailsData(command.References, command.Transitions, command.Npc, command.Aliases, command.Role),
            now,
            cancellationToken);
    }

    private async Task ChangeParentAsync(
        Article article, ArticleId? parentId, Instant now, CancellationToken cancellationToken)
    {
        var live = (await articles.ListByScopeAsync(article.Scope, cancellationToken)).ToDictionary(entry => entry.Id);

        if (parentId == article.ParentId || parentId == article.EffectiveParentId(live))
        {
            return;
        }

        if (parentId is not { } id)
        {
            article.ChangeParent(null, [], now);
            return;
        }

        var parent = live.GetValueOrDefault(id)
                     ?? throw new ReferenceNotFoundException("The article it belongs to was not found.");

        article.ChangeParent(parent, ArticleSiblings.AncestorsOf(parent, live), now);
    }
}
