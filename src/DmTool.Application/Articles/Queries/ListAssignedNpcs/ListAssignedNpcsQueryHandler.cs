using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListAssignedNpcs;

public sealed class ListAssignedNpcsQueryHandler(
    IArticleRepository articles, ArticleScopes scopes, IAuthorizationPolicy policy, ReaderLanguage readers)
    : IQueryHandler<ListAssignedNpcsQuery, IReadOnlyList<AssignedNpcResponse>>
{
    public async ValueTask<IReadOnlyList<AssignedNpcResponse>> Handle(
        ListAssignedNpcsQuery query, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(query.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeReadAsync(article, policy, cancellationToken);

        if (!article.CanHoldNpcs
            || grant.Campaign is not { } campaign
            || policy.Reveal(article.AssignedNpcs, campaign.Members) is null)
        {
            return [];
        }

        var live = (await articles.ListByScopeAsync(article.Scope, cancellationToken)).ToDictionary(other => other.Id);
        var reader = await readers.GetAsync(cancellationToken);
        var plotsAbove = ArticleSiblings.AncestorsOf(article, live)
            .Select(id => live[id])
            .Where(above => above.Category == ArticleCategory.Plot);
        var below = article.Category == ArticleCategory.Plot ? ArticleSiblings.DescendantsOf(article, live, reader) : [];
        var sources = new Dictionary<ArticleId, Article>();

        // The first source of an NPC counts
        foreach (var holder in (IEnumerable<Article>)[article, .. plotsAbove, .. below])
        {
            foreach (var npcId in policy.Reveal(holder.AssignedNpcs, campaign.Members) ?? [])
            {
                sources.TryAdd(npcId, holder);
            }
        }

        return
        [
            .. sources
                .Select(source => (Npc: live.GetValueOrDefault(source.Key), Source: source.Value))
                .Where(found => found.Npc is { IsNpc: true })
                .OrderBy(found => found.Npc!.TextFor(reader).Name, StringComparer.CurrentCultureIgnoreCase)
                .ThenBy(found => found.Npc!.Id.Value)
                .Select(found => new AssignedNpcResponse(
                    found.Npc!.Id.Value,
                    found.Npc.TextFor(reader).Name,
                    found.Npc.TextFor(reader).Role,
                    found.Npc.TextFor(reader).Summary,
                    found.Source.Id.Value,
                    found.Source.TextFor(reader).Name)),
        ];
    }
}
