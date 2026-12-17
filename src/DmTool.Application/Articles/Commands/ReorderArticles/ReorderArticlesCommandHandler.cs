using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.ReorderArticles;

public sealed class ReorderArticlesCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    IAuthorizationPolicy policy,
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
            .ToDictionary(article => article.Id);

        if (command.OrderedIds.Count != siblings.Count
            || command.OrderedIds.Distinct().Count() != siblings.Count
            || !command.OrderedIds.All(siblings.ContainsKey))
        {
            throw new DomainException("The order must list exactly the articles that belong to the same parent.");
        }

        var now = clock.GetCurrentInstant();
        var ordered = command.OrderedIds.Select(id => siblings[id]).ToList();

        for (var index = 0; index < ordered.Count; index++)
        {
            ordered[index].MoveTo(index, now);
        }

        await articles.UpdateOrdersAsync(ordered, now, cancellationToken);

        return [.. ordered.Select(article => article.ToSummary())];
    }
}
