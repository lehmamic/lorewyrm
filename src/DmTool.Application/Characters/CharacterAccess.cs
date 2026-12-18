using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

public sealed class CharacterAccess(ICampaignRepository campaigns, ICurrentUser currentUser)
{
    public async Task<Campaign> AuthorizeAsync(
        Character character, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(character.CampaignId, cancellationToken);

        return CanAccess(character, campaign, policy)
            ? campaign
            : throw new ResourceNotFoundException(CharacterLoading.Resource);
    }

    public bool CanAccess(Character character, Campaign campaign, IAuthorizationPolicy policy) =>
        policy.Can(campaign.Members, CampaignPermission.View)
        && (character.OwnerId == currentUser.Id || policy.Can(campaign.Members, CampaignPermission.EditContent));
}
