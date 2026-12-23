using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.ListGuestCampaignsOfWorld;

public sealed class ListGuestCampaignsOfWorldQueryHandler(
    ICampaignRepository campaigns,
    ISessionRepository sessions,
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    CampaignResponses responses)
    : IQueryHandler<ListGuestCampaignsOfWorldQuery, IReadOnlyList<CampaignResponse>>
{
    public async ValueTask<IReadOnlyList<CampaignResponse>> Handle(
        ListGuestCampaignsOfWorldQuery query, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(query.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.View);

        var campaignIds = (await sessions.ListByGuestWorldAsync(world.Id, cancellationToken))
            .Select(session => session.CampaignId)
            .Distinct()
            .ToList();

        if (campaignIds.Count == 0)
        {
            return [];
        }

        var visible = (await campaigns.FindByIdsAsync(campaignIds, cancellationToken))
            .Where(campaign => !campaign.IsDeleted && policy.Can(campaign.Members, CampaignPermission.ViewSecrets))
            .ToList();

        return await responses.CreateAsync(visible, cancellationToken);
    }
}
