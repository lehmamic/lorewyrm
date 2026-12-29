using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.ReorderArticles;

public sealed class ReorderArticlesCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    IAuthorizationPolicy policy,
    ReaderLanguage readers,
    IClock clock)
    : ICommandHandler<ReorderArticlesCommand, IReadOnlyList<ArticleSummaryResponse>>
{
    public async ValueTask<IReadOnlyList<ArticleSummaryResponse>> Handle(
        ReorderArticlesCommand command, CancellationToken cancellationToken)
    {
        var grant = await scopes.AuthorizeAsync(
            command.WorldId, command.CampaignId, ArticleAccessLevel.Edit, policy, cancellationToken);
        var live = (await articles.ListByScopeAsync(grant.Scope, cancellationToken)).ToDictionary(article => article.Id);
        var siblings = live.Values
            .Where(article => article.EffectiveParentId(live) == command.ParentId)
            .ToList();

        var now = clock.GetCurrentInstant();
        var ordered = ArticleOrder.Arrange(siblings, command.OrderedIds, now);
        await articles.UpdateOrdersAsync(ordered, now, cancellationToken);

        var reader = await readers.GetAsync(cancellationToken);

        return [.. ordered.Select(article => article.ToSummary(reader, policy, grant.Campaign))];
    }
}
