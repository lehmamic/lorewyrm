using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Articles;

public sealed class ArticleResponses(
    IArticleRepository articles, ArticleScopes scopes, IAuthorizationPolicy policy, ReaderLanguage readers)
{
    // Asked: read the article as a reader of that language would.
    internal async Task<ArticleResponse> CreateAsync(
        Article article, ArticleScopeGrant grant, CancellationToken cancellationToken, ContentLanguage? asked = null)
    {
        var reader = await readers.GetAsync(cancellationToken);
        var text = article.TextFor(asked ?? reader);
        var (references, transitions, role) = await VisibleLinksAsync(article, text, grant, reader, cancellationToken);
        var (playedAt, isPlayed) = article.RevealPlayed(policy, grant.SeesOnlyPublished ? null : grant.Campaign);
        var response = article.ToResponse(
            text.Name,
            text.Aliases,
            text.Summary,
            text.Content,
            text.Role,
            text.Language.Value,
            [.. article.Texts.Select(written => written.Language.Value).Order(StringComparer.Ordinal)],
            references,
            transitions,
            RevealNpc(article, text, grant),
            grant.CanEdit,
            playedAt,
            isPlayed);

        return grant.SeesOnlyPublished
            ? response with
            {
                Role = role,
                SourceKey = null,
                ParentId = await PublishedParentIdAsync(article, cancellationToken),
            }
            : response;
    }

    internal async Task<IReadOnlyList<ArticleSummaryResponse>> SummariesAsync(
        IEnumerable<Article> found, Campaign? campaign, CancellationToken cancellationToken)
    {
        var reader = await readers.GetAsync(cancellationToken);

        return
        [
            .. found.OrderBy(article => article.TextFor(reader).Name, StringComparer.CurrentCultureIgnoreCase)
                .Select(article => article.ToSummary(reader, policy, campaign)),
        ];
    }

    internal async Task<IReadOnlyList<ArticleSummaryResponse>> PublishedSummariesAsync(
        IEnumerable<Article> found, CancellationToken cancellationToken)
    {
        var published = found.Where(article => article.IsPublished).ToList();
        var ids = published.Select(article => article.Id.Value).ToHashSet();

        return
        [
            .. (await SummariesAsync(published, campaign: null, cancellationToken)).Select(summary => summary with
            {
                SourceKey = null,
                ParentId = summary.ParentId is { } parentId && ids.Contains(parentId) ? parentId : null,
            }),
        ];
    }

    private async Task<(IReadOnlyList<ArticleReferenceResponse> References, IReadOnlyList<SceneTransitionResponse> Transitions, string? Role)> VisibleLinksAsync(
        Article article,
        ArticleText text,
        ArticleScopeGrant grant,
        ContentLanguage reader,
        CancellationToken cancellationToken)
    {
        var ids = article.References.Select(reference => reference.Target)
            .Concat(article.Transitions.Select(transition => transition.Target))
            .Concat(text.RoleSource is { } source ? [source] : [])
            .ToHashSet();

        var targets = await articles.VisibleTargetsAsync(
            ids, article.Scope, scopes, policy, cancellationToken);

        var campaign = grant.SeesOnlyPublished ? null : grant.Campaign;

        var references = article.References
            .Where(reference => targets.ContainsKey(reference.Target))
            .Select(reference => new ArticleReferenceResponse(
                reference.Field,
                grant.SeesOnlyPublished
                    ? targets[reference.Target].ToSummary(reader, policy, campaign) with { SourceKey = null, ParentId = null }
                    : targets[reference.Target].ToSummary(reader, policy, campaign)))
            .ToList();

        var transitions = article.Transitions
            .Where(_ => !grant.SeesOnlyPublished)
            .Where(transition => targets.TryGetValue(transition.Target, out var target) && article.CanLeadTo(target))
            .Select(transition => new SceneTransitionResponse(
                targets[transition.Target].ToSummary(reader, policy, campaign), transition.Condition))
            .ToList();

        return (references, transitions, text.VisibleRole(targets, grant.SeesOnlyPublished));
    }

    private NpcDetailsResponse? RevealNpc(Article article, ArticleText text, ArticleScopeGrant grant)
    {
        if (!article.IsNpc || grant.Campaign is not { } campaign)
        {
            return null;
        }

        var npc = article.Npc ?? NpcDetails.Empty;

        return new NpcDetailsResponse(
            text.Npc.Appearance,
            text.Npc.Background,
            policy.Reveal(text.Npc.Motivation, campaign),
            policy.Reveal(text.Npc.Relationships, campaign),
            policy.Reveal(text.Npc.Rumours, campaign),
            policy.Reveal(text.Npc.Secret, campaign),
            npc.Statblock is { } statblock ? policy.Reveal(statblock, campaign.Members)?.ToResponse() : null,
            policy.Reveal(npc.Loot, campaign.Members)?.Select(item => item.ToResponse()).ToList(),
            policy.Reveal(article.Vitals ?? new(NpcVitals.None), campaign.Members)?.ToResponse());
    }

    private async Task<Guid?> PublishedParentIdAsync(Article article, CancellationToken cancellationToken) =>
        article.ParentId is { } parentId
        && await articles.FindByIdAsync(parentId, cancellationToken) is { IsDeleted: false, IsPublished: true } parent
            ? parent.Id.Value
            : null;
}
