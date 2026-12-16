using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.ListMyCampaigns;

public sealed class ListMyCampaignsQueryHandler(
    ICampaignRepository campaigns,
    IWorldRepository worlds,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListMyCampaignsQuery, IReadOnlyList<CampaignResponse>>
{
    public async ValueTask<IReadOnlyList<CampaignResponse>> Handle(
        ListMyCampaignsQuery query, CancellationToken cancellationToken)
    {
        var mine = await campaigns.ListForMemberAsync(currentUser.Id, cancellationToken);

        return await mine.ToResponsesAsync(worlds, policy, cancellationToken);
    }
}
