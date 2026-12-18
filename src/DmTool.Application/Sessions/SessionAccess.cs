using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

public sealed class SessionAccess(ICampaignRepository campaigns)
{
    public async Task<Campaign> AuthorizeViewAsync(
        Session session, IAuthorizationPolicy policy, CancellationToken cancellationToken) =>
        await campaigns.FindByIdAsync(session.CampaignId, cancellationToken) is { IsDeleted: false } campaign
        && policy.Can(campaign.Members, CampaignPermission.View)
            ? campaign
            : throw new ResourceNotFoundException(SessionLoading.Resource);

    public async Task<Campaign> AuthorizeEditAsync(
        Session session, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var campaign = await AuthorizeViewAsync(session, policy, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        return campaign;
    }

    public async Task<Campaign> AuthorizePlayerAsync(
        Session session, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var campaign = await AuthorizeViewAsync(session, policy, cancellationToken);

        return policy.RoleIn(campaign.Members) == CampaignRole.Player
            ? campaign
            : throw new AccessDeniedException("Only players vote on dates. A game master fixes the date.");
    }
}
