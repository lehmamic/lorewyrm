using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Users;

namespace DmTool.Application.Characters;

public sealed class CharacterResponses(
    ICampaignRepository campaigns,
    IUserRepository users,
    RuleSystemDirectory ruleSystems,
    CharacterAccess access,
    IAuthorizationPolicy policy)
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

        var systems = await ruleSystems.LoadAsync(cancellationToken);

        return [.. characters.Select(character => Create(character, systems, campaignsById, ownersById))];
    }

    private CharacterResponse Create(
        Character character,
        InstalledRuleSystems systems,
        Dictionary<CampaignId, Campaign> campaignsById,
        Dictionary<UserId, User> ownersById)
    {
        var isOwner = access.IsOwner(character);
        var current = character.CampaignId is { } id ? campaignsById.GetValueOrDefault(id) : null;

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
            viewerCanEdit: access.CanAccess(character, current, policy),
            viewerIsOwner: isOwner,
            viewerCanChangeOwner: character.CanChangeOwner
                                  && current is { IsDeleted: false }
                                  && policy.Can(current.Members, CampaignPermission.EditContent));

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
