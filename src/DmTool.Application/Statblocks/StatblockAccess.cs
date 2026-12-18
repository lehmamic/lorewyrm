using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Statblocks;

public sealed class StatblockAccess(ICampaignRepository campaigns)
{
    public async Task<Campaign> AuthorizeAsync(
        CampaignId campaignId,
        CampaignPermission permission,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(campaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        if (!policy.Can(campaign.Members, CampaignPermission.ViewSecrets))
        {
            throw new ResourceNotFoundException(StatblockLoading.Resource);
        }

        policy.EnsureCan(campaign.Members, permission);
        return campaign;
    }
}
