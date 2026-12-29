using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Migrations;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Compendium;

public sealed class ReferencingObjectDescriber(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    ISessionRepository sessions,
    CharacterAccess characterAccess,
    ICurrentUser currentUser,
    ReaderLanguage readers)
{
    internal async Task<IReadOnlyList<CompendiumReferenceResponse>> DescribeAsync(
        IReadOnlyCollection<EntryReferenceHit> hits,
        IReadOnlyDictionary<string, string> entryNames,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var documents = hits.Select(hit => hit.Document).Distinct().ToArray();
        var logged = (await sessions.FindByIdsAsync(
                [.. documents.OfType<SessionLog>().Select(log => log.SessionId).Distinct()], cancellationToken))
            .ToDictionary(session => session.Id);
        var campaignsById = (await campaigns.FindByIdsAsync(
                [.. documents.Select(CampaignOf).OfType<CampaignId>().Distinct()], cancellationToken))
            .ToDictionary(campaign => campaign.Id);
        var worldsById = (await worlds.FindByIdsAsync(
                [
                    .. documents.Select(WorldOf).OfType<WorldId>()
                        .Concat(campaignsById.Values.Select(campaign => campaign.WorldId))
                        .Distinct(),
                ],
                cancellationToken))
            .ToDictionary(world => world.Id);

        var reader = await readers.GetAsync(cancellationToken);

        return
        [
            .. hits.GroupBy(hit => (hit.Place, hit.Kind, hit.Id))
                .Select(group => Describe(
                    group.First(),
                    [
                        .. group.Select(hit => new ReferencedEntryResponse(hit.EntryId, entryNames[hit.EntryId]))
                            .OrderBy(entry => entry.Name, StringComparer.OrdinalIgnoreCase)
                            .ThenBy(entry => entry.Id, StringComparer.Ordinal),
                    ]))
                .OrderBy(reference => reference.Place)
                .ThenBy(reference => reference.Name, StringComparer.OrdinalIgnoreCase)
                .ThenBy(reference => reference.Id),
        ];

        CompendiumReferenceResponse Describe(EntryReferenceHit hit, IReadOnlyList<ReferencedEntryResponse> entries)
        {
            var campaign = CampaignOf(hit.Document) is { } campaignId ? campaignsById.GetValueOrDefault(campaignId) : null;
            if (hit.Document is Character && campaign is { IsDeleted: true })
            {
                campaign = null;
            }

            var worldId = WorldOf(hit.Document) ?? campaign?.WorldId;
            var world = worldId is { } id ? worldsById.GetValueOrDefault(id) : null;
            var isParentDeleted = hit.Document is not Character && (campaign?.IsDeleted == true || world?.IsDeleted == true);
            var editsCampaign = campaign is not null && policy.Can(campaign.Members, CampaignPermission.EditContent);
            var editsWorld = world is not null && policy.Can(world.Members, WorldPermission.EditContent);

            var (name, category, sessionId, isDeleted, mayOpen) = hit.Document switch
            {
                Character character => (
                    character.Name, default(ArticleCategory?), default(SessionId?), character.IsDeleted,
                    characterAccess.CanAccess(character, campaign, policy)),
                Statblock statblock => (statblock.Name, null, null, statblock.IsDeleted, editsCampaign),
                Article article => (
                    article.TextFor(reader).Name, article.Category, null, article.IsDeleted,
                    article.Scope.IsCampaign ? editsCampaign : editsWorld),
                Encounter encounter => (encounter.Title, null, null, encounter.IsDeleted, editsCampaign),
                Session session => (session.Title, null, null, session.IsDeleted, editsCampaign),
                SessionLog log => (
                    logged.GetValueOrDefault(log.SessionId)?.Title, null, log.SessionId, log.IsDeleted,
                    campaign is not null
                    && logged.GetValueOrDefault(log.SessionId) is { IsDeleted: false } session
                    && log.IsVisibleTo(currentUser.Id, policy.RoleIn(campaign.Members), session.Status)),
                World referenced => (referenced.Name, null, null, referenced.IsDeleted, editsWorld),
                Campaign referenced => (referenced.Name, null, null, referenced.IsDeleted, editsCampaign),
                _ => throw new InvalidOperationException($"A {hit.Kind} cannot be described."),
            };

            return new CompendiumReferenceResponse(
                hit.Place,
                hit.Kind,
                hit.Id,
                name,
                campaign?.Id,
                campaign?.Name,
                world?.Id,
                world?.Name,
                category,
                sessionId,
                isDeleted || isParentDeleted,
                !isDeleted && !isParentDeleted && mayOpen,
                entries);
        }
    }

    private static CampaignId? CampaignOf(object document) =>
        document switch
        {
            Character character => character.CampaignId,
            Statblock statblock => statblock.CampaignId,
            Article article => article.Scope.CampaignId,
            Encounter encounter => encounter.CampaignId,
            Session session => session.CampaignId,
            SessionLog log => log.CampaignId,
            Campaign campaign => campaign.Id,
            _ => null,
        };

    private static WorldId? WorldOf(object document) =>
        document switch
        {
            Article article => article.Scope.WorldId,
            World world => world.Id,
            _ => null,
        };
}
