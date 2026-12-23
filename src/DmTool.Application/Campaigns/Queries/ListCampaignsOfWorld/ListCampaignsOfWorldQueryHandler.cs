using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.ListCampaignsOfWorld;

public sealed class ListCampaignsOfWorldQueryHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    IAuthorizationPolicy policy,
    CampaignResponses responses)
    : IQueryHandler<ListCampaignsOfWorldQuery, IReadOnlyList<CampaignResponse>>
{
    public async ValueTask<IReadOnlyList<CampaignResponse>> Handle(
        ListCampaignsOfWorldQuery query, CancellationToken cancellationToken)
    {
        var world = await worlds.LoadLiveAsync(query.WorldId, cancellationToken);
        policy.EnsureCan(world.Members, WorldPermission.View);

        var inWorld = await campaigns.ListByWorldAsync(world.Id, cancellationToken);
        var visible = inWorld.Where(campaign => policy.Can(campaign.Members, CampaignPermission.View)).ToList();

        return await responses.CreateAsync(visible, cancellationToken);
    }
}
