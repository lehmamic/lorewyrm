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
    ArticleResponses responses,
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
        var scenes = fights.SelectMany(encounter => encounter.SceneIds).ToHashSet();
        var mentions = new NpcMentions(npc, query.LinkId);

        var live = (await articles.ListByScopeAsync(npc.Scope, cancellationToken)).ToDictionary(article => article.Id);
        var candidates = live.Values
            .Where(article => article.Category is ArticleCategory.Plot or ArticleCategory.Scene)
            .ToList();
        var holders = candidates
            .Where(article => policy.Reveal(article.AssignedNpcs, grant.Campaign.Members)?.Contains(npc.Id) == true)
            .Select(article => article.Id)
            .ToHashSet();
        var aboveHolders = holders.SelectMany(id => ArticleSiblings.AncestorsOf(live[id], live)).ToHashSet();
        var appearances = candidates
            .Where(article => article.Id == npc.ParentId
                              || holders.Contains(article.Id)
                              || (article.Category == ArticleCategory.Plot && aboveHolders.Contains(article.Id))
                              || scenes.Contains(article.Id)
                              || mentions.IsIn(article));
        var found = await responses.SummariesAsync(appearances, grant.Campaign, cancellationToken);

        return new NpcAppearancesResponse(
            found,
            [.. fights.Select(encounter => new EncounterLinkResponse(encounter.Id.Value, encounter.Title))],
            [.. found.Where(article => holders.Contains(ArticleId.From(article.Id))).Select(article => article.Id)]);
    }
}
