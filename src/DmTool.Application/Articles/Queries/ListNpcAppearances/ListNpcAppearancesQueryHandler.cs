using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListNpcAppearances;

public sealed class ListNpcAppearancesQueryHandler(
    IArticleRepository articles,
    IEncounterRepository encounters,
    ArticleScopes scopes,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListNpcAppearancesQuery, NpcAppearancesResponse>
{
    public async ValueTask<NpcAppearancesResponse> Handle(
        ListNpcAppearancesQuery query, CancellationToken cancellationToken)
    {
        var npc = await articles.LoadLiveAsync(query.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(npc.Scope, ArticleAccessLevel.View, policy, cancellationToken);
        npc.EnsureIsNpc();

        var fights = (await encounters.ListByCampaignAsync(grant.Campaign!.Id, cancellationToken))
            .Where(encounter => encounter.Combatants.Any(combatant => combatant.Source.NpcId == npc.Id))
            .OrderBy(encounter => encounter.Title, StringComparer.CurrentCultureIgnoreCase)
            .ToList();
        var scenes = fights.Select(encounter => encounter.SceneId).OfType<ArticleId>().ToHashSet();
        var mentions = new NpcMentions(npc, query.LinkId);

        var found = (await articles.ListByScopeAsync(npc.Scope, cancellationToken))
            .Where(article => article.Category is ArticleCategory.Plot or ArticleCategory.Scene)
            .Where(article => article.Id == npc.ParentId || scenes.Contains(article.Id) || mentions.IsIn(article));

        return new NpcAppearancesResponse(
            found.ToSummaries(),
            [.. fights.Select(encounter => new EncounterLinkResponse(encounter.Id.Value, encounter.Title))]);
    }
}
