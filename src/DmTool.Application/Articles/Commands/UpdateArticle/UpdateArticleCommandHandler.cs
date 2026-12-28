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
        var references = ArticleReferenceFields.WithCurrentNames(
            command.References, reference => reference.Field, (reference, field) => reference with { Field = field });
        var visibility = await scopes.VisibilityAsync(article.Scope, policy, cancellationToken);
        var sent = await LoadTargetsAsync(article, references, visibility, cancellationToken);
        var hidden = await HiddenWorldReferencesAsync(article, references, visibility, cancellationToken);
        var formerRoles = sent.Where(reference => reference.Field == ArticleReferenceFields.FormerRole).ToList();
        article.ReplaceReferences([.. sent.Except(formerRoles), .. hidden], now);
        ChangeRole(article, command.Role, formerRoles.Select(reference => reference.Target).FirstOrDefault(), now);
        await ChangeNpcAsync(article, grant, command.Npc, now, cancellationToken);

        if (command.Aliases is { } aliases)
        {
            article.ChangeAliases(aliases, now);
        }

        if (command.Transitions is { } transitions)
        {
            await articles.ReplaceTransitionsAsync(article, transitions, now, cancellationToken);
        }
    }

    private static void ChangeRole(Article article, string? role, Article? formerRole, Instant now)
    {
        if (formerRole is not null)
        {
            article.TakeRoleFrom(formerRole, now);
        }

        if (role is not null)
        {
            article.ChangeRole(role, now);
        }
    }

    private async Task ChangeNpcAsync(
        Article article, ArticleScopeGrant grant, NpcDetailsData? npc, Instant now, CancellationToken cancellationToken)
    {
        if (npc is null)
        {
            return;
        }

        article.EnsureIsNpc();
        var (details, keepsSource) = await npcReferences.ResolveAsync(grant.Campaign!, article, npc, cancellationToken);
        article.ChangeNpc(details, now, keepsSource);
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

    private async Task<IReadOnlyCollection<(string Field, Article Target)>> HiddenWorldReferencesAsync(
        Article article,
        IReadOnlyList<ArticleReferenceData> references,
        ArticleVisibility visibility,
        CancellationToken cancellationToken)
    {
        var sentFields = references.Select(reference => reference.Field).ToHashSet();
        var kept = article.References.Where(reference => !sentFields.Contains(reference.Field)).ToList();

        if (!article.Scope.IsCampaign || kept.Count == 0)
        {
            return [];
        }

        var worldTargets = (await articles.ListByIdsAsync([.. kept.Select(reference => reference.Target)], cancellationToken))
            .Where(target => !target.IsDeleted && !target.Scope.IsCampaign && article.Scope.CanReference(target.Scope))
            .Where(target => !visibility.CanSee(target))
            .ToDictionary(target => target.Id);

        return
        [
            .. kept
                .Where(reference => worldTargets.ContainsKey(reference.Target))
                .Select(reference => (reference.Field, worldTargets[reference.Target])),
        ];
    }

    private async Task<IReadOnlyCollection<(string Field, Article Target)>> LoadTargetsAsync(
        Article article,
        IReadOnlyList<ArticleReferenceData> references,
        ArticleVisibility visibility,
        CancellationToken cancellationToken)
    {
        if (references.Count == 0)
        {
            return [];
        }

        var targets = (await articles.ListByIdsAsync([.. references.Select(reference => reference.TargetId)], cancellationToken))
            .ToDictionary(target => target.Id);

        var stored = article.References.Select(reference => reference.Target).ToHashSet();

        if (targets.Values.Any(target => !target.Scope.IsCampaign
                                         && !target.IsDeleted
                                         && article.Scope.CanReference(target.Scope)
                                         && !stored.Contains(target.Id)
                                         && !visibility.CanSee(target)))
        {
            throw new ReferenceNotFoundException("The referenced article is not available here.");
        }

        return
        [
            .. references.Select(reference => (
                reference.Field,
                targets.GetValueOrDefault(reference.TargetId)
                ?? throw new ReferenceNotFoundException("The referenced article was not found."))),
        ];
    }
}
