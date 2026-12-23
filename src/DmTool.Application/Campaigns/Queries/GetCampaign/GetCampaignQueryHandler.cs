using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Campaigns.Queries.GetCampaign;

public sealed class GetCampaignQueryHandler(
    ICampaignRepository campaigns,
    IAuthorizationPolicy policy,
    CampaignResponses responses)
    : IQueryHandler<GetCampaignQuery, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(GetCampaignQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
