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
    IAuthorizationPolicy policy,
    ReaderLanguage readers)
    : IQueryHandler<ListCampaignNpcsQuery, IReadOnlyList<NpcSummaryResponse>>
{
    public async ValueTask<IReadOnlyList<NpcSummaryResponse>> Handle(
        ListCampaignNpcsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var seesOnlyPublished = !policy.Can(campaign.Members, CampaignPermission.ViewSecrets);
        var scope = ArticleScope.OfCampaign(campaign.WorldId, campaign.Id);
        var companions = (await characters.ListOutlinesByCampaignAsync(campaign.Id, cancellationToken))
            .Where(character => character.IsCompanion && access.CanRead(character, campaign, policy))
            .Select(character => character.CompanionArticleId)
            .ToHashSet();
        var reader = await readers.GetAsync(cancellationToken);
        var npcs = (await articles.ListOutlinesByScopeAsync(scope, cancellationToken))
            .Where(article => article.IsNpc && (!seesOnlyPublished || article.IsPublished) && !companions.Contains(article.Id))
            .OrderBy(article => article.TextFor(reader).Name, StringComparer.CurrentCultureIgnoreCase)
            .ToList();

        var ids = npcs.SelectMany(npc => npc.References).Select(reference => reference.Target)
            .Concat(npcs.SelectMany(npc => npc.Texts).Select(text => text.RoleSource).OfType<ArticleId>())
            .Concat(npcs.Select(npc => npc.ParentId).OfType<ArticleId>())
            .ToHashSet();
        var targets = await articles.VisibleTargetsAsync(
            ids, scope, scopes, policy, cancellationToken);

        return [.. npcs.Select(Summary)];

        NpcSummaryResponse Summary(Article npc)
        {
            var text = npc.TextFor(reader);

            return new NpcSummaryResponse(
                npc.Id.Value,
                text.Name,
                text.Summary,
                npc.Status,
                npc.IsPublished,
                text.VisibleRole(targets, seesOnlyPublished),
                NameOf(npc, ArticleReferenceFields.Faction, targets, reader),
                NameOf(npc, ArticleReferenceFields.Location, targets, reader),
                ParentOf(npc, targets, reader),
                [.. npc.SearchTextsBeside(text, withSummaries: true), .. OtherRoles(npc, text)]);
        }

        IEnumerable<string> OtherRoles(Article npc, ArticleText shown) =>
            npc.Texts.Where(text => text != shown).Select(text => text.VisibleRole(targets, seesOnlyPublished)).OfType<string>();
    }

    private static string? NameOf(
        Article npc, string field, IReadOnlyDictionary<ArticleId, Article> targets, ContentLanguage reader) =>
        npc.References.FirstOrDefault(reference => reference.Field == field) is { } reference
            ? targets.GetValueOrDefault(reference.Target)?.TextFor(reader).Name
            : null;

    private static NpcParentResponse? ParentOf(
        Article npc, IReadOnlyDictionary<ArticleId, Article> targets, ContentLanguage reader) =>
        npc.ParentId is { } parentId && targets.GetValueOrDefault(parentId) is { } parent
            ? new NpcParentResponse(parent.Id.Value, parent.TextFor(reader).Name)
            : null;
}
