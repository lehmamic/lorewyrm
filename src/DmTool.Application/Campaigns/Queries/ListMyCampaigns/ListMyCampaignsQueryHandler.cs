using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.ListMyCampaigns;

[AllowWithoutResourceAuthorization("Lists only the campaigns the caller is a member of.")]
public sealed class ListMyCampaignsQueryHandler(
    ICampaignRepository campaigns,
    CampaignResponses responses,
    ICurrentUser currentUser)
    : IQueryHandler<ListMyCampaignsQuery, IReadOnlyList<CampaignResponse>>
{
    public async ValueTask<IReadOnlyList<CampaignResponse>> Handle(
        ListMyCampaignsQuery query, CancellationToken cancellationToken)
    {
        var mine = await campaigns.ListForMemberAsync(currentUser.Id, cancellationToken);

        return await responses.CreateAsync(mine, cancellationToken);
    }
}
