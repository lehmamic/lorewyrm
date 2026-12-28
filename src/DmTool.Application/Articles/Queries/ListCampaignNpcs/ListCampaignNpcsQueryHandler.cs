using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Characters;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Articles.Queries.ListCampaignNpcs;

public sealed class ListCampaignNpcsQueryHandler(
    IArticleRepository articles,
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    CharacterAccess access,
    ArticleScopes scopes,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignNpcsQuery, IReadOnlyList<NpcSummaryResponse>>
{
    public async ValueTask<IReadOnlyList<NpcSummaryResponse>> Handle(
        ListCampaignNpcsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var seesOnlyPublished = !policy.Can(campaign.Members, CampaignPermission.ViewSecrets);
        var scope = ArticleScope.OfCampaign(campaign.WorldId, campaign.Id);
        var companions = (await characters.ListByCampaignAsync(campaign.Id, cancellationToken))
            .Where(character => character.IsCompanion && access.CanAccess(character, campaign, policy))
            .Select(character => character.CompanionArticleId)
            .ToHashSet();
        var npcs = (await articles.ListByScopeAsync(scope, cancellationToken))
            .Where(article => article.IsNpc && (!seesOnlyPublished || article.IsPublished) && !companions.Contains(article.Id))
            .OrderBy(article => article.Name, StringComparer.CurrentCultureIgnoreCase)
            .ToList();

        var ids = npcs.SelectMany(npc => npc.References).Select(reference => reference.Target)
            .Concat(npcs.Select(npc => npc.RoleSource).OfType<ArticleId>())
            .Concat(npcs.Select(npc => npc.ParentId).OfType<ArticleId>())
            .ToHashSet();
        var targets = await articles.VisibleTargetsAsync(
            ids, scope, scopes, policy, cancellationToken);

        return
        [
            .. npcs.Select(npc => new NpcSummaryResponse(
                npc.Id.Value,
                npc.Name,
                npc.Summary,
                npc.Status,
                npc.IsPublished,
                npc.VisibleRole(targets, seesOnlyPublished),
                NameOf(npc, ArticleReferenceFields.Faction, targets),
                NameOf(npc, ArticleReferenceFields.Location, targets),
                ParentOf(npc, targets))),
        ];
    }

    private static string? NameOf(Article npc, string field, IReadOnlyDictionary<ArticleId, Article> targets) =>
        npc.References.FirstOrDefault(reference => reference.Field == field) is { } reference
            ? targets.GetValueOrDefault(reference.Target)?.Name
            : null;

    private static NpcParentResponse? ParentOf(Article npc, IReadOnlyDictionary<ArticleId, Article> targets) =>
        npc.ParentId is { } parentId && targets.GetValueOrDefault(parentId) is { } parent
            ? new NpcParentResponse(parent.Id.Value, parent.Name)
            : null;
}
