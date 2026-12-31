using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

public sealed class CharacterAccess(ICampaignRepository campaigns, ICurrentUser currentUser)
{
    public async Task<Campaign?> AuthorizeReadAsync(
        Character character, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var campaign = await FindLiveCampaignAsync(character, cancellationToken);

        return CanRead(character, campaign, policy)
            ? campaign
            : throw new ResourceNotFoundException(CharacterLoading.Resource);
    }

    public async Task<Campaign?> AuthorizeEditAsync(
        Character character, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var campaign = await AuthorizeReadAsync(character, policy, cancellationToken);

        return CanEdit(character, campaign, policy)
            ? campaign
            : throw new AccessDeniedException("Only the player and the game masters of the campaign change a character.");
    }

    public bool CanRead(Character character, Campaign? campaign, IAuthorizationPolicy policy) =>
        CanEdit(character, campaign, policy)
        || (character.IsShownToTheParty
            && campaign is { IsDeleted: false }
            && campaign.Id == character.CampaignId
            && policy.Can(campaign.Members, CampaignPermission.View));

    public bool CanEdit(Character character, Campaign? campaign, IAuthorizationPolicy policy) =>
        IsOwner(character)
        || (campaign is { IsDeleted: false } && policy.Can(campaign.Members, CampaignPermission.EditContent));

    public CharacterAdditionAccess AdditionAccessOf(Character character, Campaign? campaign, IAuthorizationPolicy policy)
    {
        if (campaign is not { IsDeleted: false })
        {
            return IsOwner(character) ? CharacterAdditionAccess.All : CharacterAdditionAccess.None;
        }

        if (policy.Can(campaign.Members, CampaignPermission.EditContent))
        {
            return CharacterAdditionAccess.All;
        }

        return IsOwner(character) ? CharacterAdditionAccess.OwnEntries : CharacterAdditionAccess.None;
    }

    public bool IsOwner(Character character) =>
        currentUser.IsAuthenticated && character.OwnerId is { } owner && owner == currentUser.Id;

    public async Task<Campaign?> FindLiveCampaignAsync(Character character, CancellationToken cancellationToken) =>
        character.CampaignId is { } id
        && await campaigns.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } live
            ? live
            : null;
}
