using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using NodaTime;

namespace DmTool.Application.Articles;

public sealed class ArticleDetails(
    IArticleRepository articles, ArticleScopes scopes, NpcReferences npcReferences, IAuthorizationPolicy policy)
{
    internal async Task ApplyAsync(
        Article article,
        ArticleScopeGrant grant,
        ContentLanguage language,
        ArticleDetailsData details,
        Instant now,
        CancellationToken cancellationToken)
    {
        var references = ArticleReferenceFields.WithCurrentNames(
            details.References, reference => reference.Field, (reference, field) => reference with { Field = field });
        var visibility = await scopes.VisibilityAsync(article.Scope, policy, cancellationToken);
        var sent = await LoadTargetsAsync(article, references, visibility, cancellationToken);
        var hidden = await HiddenWorldReferencesAsync(article, references, visibility, cancellationToken);
        var formerRoles = sent.Where(reference => reference.Field == ArticleReferenceFields.FormerRole).ToList();
        article.ReplaceReferences([.. sent.Except(formerRoles), .. hidden], now);
        ChangeRole(article, language, details.Role, formerRoles.Select(reference => reference.Target).FirstOrDefault(), now);
        await ChangeNpcAsync(article, grant, language, details.Npc, now, cancellationToken);

        if (details.Aliases is { } aliases)
        {
            article.ChangeAliases(language, aliases, now);
        }

        if (details.Transitions is { } transitions)
        {
            await articles.ReplaceTransitionsAsync(article, transitions, now, cancellationToken);
        }
    }

    private static void ChangeRole(
        Article article, ContentLanguage language, string? role, Article? formerRole, Instant now)
    {
        if (formerRole is not null)
        {
            article.TakeRoleFrom(language, formerRole, now);
        }

        if (role is not null)
        {
            article.ChangeRole(language, role, now);
        }
    }

    private async Task ChangeNpcAsync(
        Article article,
        ArticleScopeGrant grant,
        ContentLanguage language,
        NpcDetailsData? npc,
        Instant now,
        CancellationToken cancellationToken)
    {
        if (npc is null)
        {
            return;
        }

        article.EnsureIsNpc();
        var (details, keepsSource) = await npcReferences.ResolveAsync(grant.Campaign!, article, npc, cancellationToken);
        article.ChangeNpc(details, now, keepsSource);
        article.ChangeNpcTexts(
            language,
            new NpcTexts(npc.Appearance, npc.Background, npc.Motivation, npc.Relationships, npc.Rumours, npc.Secret),
            now);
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
