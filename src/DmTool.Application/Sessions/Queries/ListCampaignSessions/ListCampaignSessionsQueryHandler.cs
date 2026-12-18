using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListCampaignSessions;

public sealed class ListCampaignSessionsQueryHandler(
    ICampaignRepository campaigns, ISessionRepository sessions, SessionResponses responses, IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignSessionsQuery, IReadOnlyList<SessionResponse>>
{
    public async ValueTask<IReadOnlyList<SessionResponse>> Handle(
        ListCampaignSessionsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var found = await sessions.ListByCampaignsAsync([campaign.Id], cancellationToken);

        return await responses.CreateAsync([.. found.OrderBy(session => session.CreatedAt)], [campaign], cancellationToken);
    }
}
