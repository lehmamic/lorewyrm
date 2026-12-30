using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Users;

namespace DmTool.Application.Characters;

public sealed class CharacterResponses(
    ICampaignRepository campaigns,
    IUserRepository users,
    IArticleRepository articles,
    RuleSystemDirectory ruleSystems,
    CharacterAccess access,
    IAuthorizationPolicy policy,
    CharacterRules rules)
{
    public async Task<CharacterResponse> CreateAsync(Character character, CancellationToken cancellationToken) =>
        (await CreateAsync([character], cancellationToken))[0];

    public async Task<IReadOnlyList<CharacterResponse>> CreateAsync(
        IReadOnlyList<Character> characters, CancellationToken cancellationToken)
    {
        CampaignId[] campaignIds =
        [
            .. characters
                .SelectMany(character => character.Assignments.Select(assignment => assignment.CampaignId)
                    .Concat(character.Origin is { } origin ? [origin.CampaignId] : []))
                .Distinct(),
        ];
        UserId[] ownerIds = [.. characters.Select(character => character.OwnerId).OfType<UserId>().Distinct()];

        var campaignsById = campaignIds.Length == 0
            ? []
            : (await campaigns.FindByIdsAsync(campaignIds, cancellationToken)).ToDictionary(campaign => campaign.Id);
        var ownersById = ownerIds.Length == 0
            ? []
            : (await users.FindByIdsAsync(ownerIds, cancellationToken)).ToDictionary(user => user.Id);

        ArticleId[] articleIds = [.. characters.Select(character => character.CompanionArticleId).OfType<ArticleId>()];
        var articlesById = articleIds.Length == 0
            ? []
            : (await articles.ListByIdsAsync(articleIds, cancellationToken)).ToDictionary(article => article.Id);

        var systems = await ruleSystems.LoadAsync(cancellationToken);

        var responses = new List<CharacterResponse>(characters.Count);
        foreach (var character in characters)
        {
            var response = Create(character, systems, campaignsById, ownersById, articlesById);
            if (!response.ViewerCanEdit)
            {
                responses.Add(ForReader(response));
                continue;
            }

            responses.Add(response.Draft is { } draft
                ? response with { Draft = draft with { Kept = await KeptAsync(character, campaignsById, cancellationToken) } }
                : response);
        }

        return responses;
    }

    private static CharacterResponse ForReader(CharacterResponse response) =>
        response with { Draft = null, Play = CharacterPlay.WithoutNotes(response.Play), NpcReturnRequestedAt = null };

    private async Task<string?> KeptAsync(
        Character character, Dictionary<CampaignId, Campaign> campaignsById, CancellationToken cancellationToken)
    {
        if (character is not { WorkflowBase: { } finished, Draft: { } draft })
        {
            return null;
        }

        var campaign = LiveCampaignOf(character, campaignsById);
        var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin;

        return plugin is not null
               && PluginWorkflow.FindOrDefault(plugin.Pack, draft.WorkflowId) is { } workflow
            ? CharacterState.KeptOf(finished, workflow)
            : null;
    }

    private static Campaign? LiveCampaignOf(Character character, Dictionary<CampaignId, Campaign> campaignsById) =>
        character.CampaignId is { } id && campaignsById.GetValueOrDefault(id) is { IsDeleted: false } live ? live : null;

    private CharacterResponse Create(
        Character character,
        InstalledRuleSystems systems,
        Dictionary<CampaignId, Campaign> campaignsById,
        Dictionary<UserId, User> ownersById,
        Dictionary<ArticleId, Article> articlesById)
    {
        var isOwner = access.IsOwner(character);
        var current = character.CampaignId is { } id ? campaignsById.GetValueOrDefault(id) : null;
        var live = LiveCampaignOf(character, campaignsById);
        var isGameMaster = live is not null && policy.Can(live.Members, CampaignPermission.EditContent);
        var npc = character.CompanionArticleId is { } articleId
                  && articlesById.GetValueOrDefault(articleId) is { IsDeleted: false } article
            ? article
            : null;

        return character.ToResponse(
            systems.Describe(character.RuleSystemId).ToResponse(),
            CharacterState.LevelOf(character.State),
            character.OwnerId is { } owner ? ownersById.GetValueOrDefault(owner)?.DisplayName : null,
            character.CampaignId is { } currentId ? Reference(currentId) : null,
            [
                .. character.Assignments
                    .Select(assignment => Reference(assignment.CampaignId) is { } campaign
                        ? new CampaignAssignmentResponse(campaign, assignment.AssignedAt, assignment.EndedAt)
                        : null)
                    .OfType<CampaignAssignmentResponse>(),
            ],
            character.Origin is { } origin && Reference(origin.CampaignId) is { } source
                ? new CharacterOriginResponse(origin.CharacterId.Value, source, origin.TransferredAt)
                : null,
            viewerCanEdit: access.CanEdit(character, current, policy),
            viewerIsOwner: isOwner,
            viewerCanChangeOwner: character.CanChangeOwner && isGameMaster,
            ruleOptions: CharacterRules.PlaysBy(character, live) ? RuleOptionResponse.From(live.RuleOptions) : [],
            viewerCanChangeAdditions: access.CanChangeAdditions(character, live, policy),
            companionArticleId: npc is not null && live is not null && CanOpen(npc, live) ? npc.Id.Value : null,
            viewerCanMakeNpc: npc is { IsNpc: true } && isGameMaster,
            viewerIsGameMaster: isGameMaster);

        bool CanOpen(Article article, Campaign campaign) =>
            policy.Can(campaign.Members, CampaignPermission.ViewSecrets)
            || (article.IsPublished && policy.Can(campaign.Members, CampaignPermission.View));

        CharacterCampaignResponse? Reference(CampaignId campaignId)
        {
            var campaign = campaignsById.GetValueOrDefault(campaignId);
            var isMember = campaign is not null && policy.Can(campaign.Members, CampaignPermission.View);

            return isOwner || isMember
                ? new CharacterCampaignResponse(
                    campaignId.Value, campaign?.Name, ViewerCanOpen: isMember && campaign is { IsDeleted: false })
                : null;
        }
    }
}
