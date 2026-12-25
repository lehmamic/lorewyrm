using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

public sealed class CharacterAccess(ICampaignRepository campaigns, ICurrentUser currentUser)
{
    public async Task<Campaign?> AuthorizeAsync(
        Character character, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var campaign = character.CampaignId is { } id
                       && await campaigns.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } live
            ? live
            : null;

        return CanAccess(character, campaign, policy)
            ? campaign
            : throw new ResourceNotFoundException(CharacterLoading.Resource);
    }

    public bool CanAccess(Character character, Campaign? campaign, IAuthorizationPolicy policy) =>
        IsOwner(character)
        || (campaign is { IsDeleted: false } && policy.Can(campaign.Members, CampaignPermission.EditContent));

    public bool CanChangeAdditions(Character character, Campaign? campaign, IAuthorizationPolicy policy) =>
        campaign is { IsDeleted: false }
            ? policy.Can(campaign.Members, CampaignPermission.EditContent)
            : IsOwner(character);

    public void EnsureCanChangeAdditions(Character character, Campaign? campaign, IAuthorizationPolicy policy)
    {
        if (!CanChangeAdditions(character, campaign, policy))
        {
            throw new AccessDeniedException("Only the game master of the campaign changes the additions of a character.");
        }
    }

    public bool IsOwner(Character character) =>
        currentUser.IsAuthenticated && character.OwnerId is { } owner && owner == currentUser.Id;
}
