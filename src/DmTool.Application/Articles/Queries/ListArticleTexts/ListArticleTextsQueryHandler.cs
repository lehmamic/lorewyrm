using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListArticleTexts;

public sealed class ListArticleTextsQueryHandler(
    IArticleRepository articles, ArticleScopes scopes, IAuthorizationPolicy policy)
    : IQueryHandler<ListArticleTextsQuery, IReadOnlyList<ArticleTextResponse>>
{
    public async ValueTask<IReadOnlyList<ArticleTextResponse>> Handle(
        ListArticleTextsQuery query, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(query.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeReadAsync(article, policy, cancellationToken);

        if (!grant.CanEdit)
        {
            return [];
        }

        return
        [
            .. article.Texts.OrderBy(text => text.Language.Value, StringComparer.Ordinal).Select(text => new ArticleTextResponse(
                text.Language.Value,
                text.Name,
                text.Aliases,
                text.Summary,
                text.Role,
                text.Content,
                article.IsNpc && grant.Campaign is { } campaign ? Npc(text.Npc, campaign) : null)),
        ];
    }

    private ArticleNpcTextsResponse Npc(NpcTexts npc, Campaign campaign) =>
        new(
            npc.Appearance,
            npc.Background,
            policy.Reveal(npc.Motivation, campaign),
            policy.Reveal(npc.Relationships, campaign),
            policy.Reveal(npc.Rumours, campaign),
            policy.Reveal(npc.Secret, campaign));
}
