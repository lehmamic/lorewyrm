using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Sessions.Queries.ListMySessions;

public sealed class ListMySessionsQueryHandler(
    ICampaignRepository campaigns,
    ISessionRepository sessions,
    SessionResponses responses,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListMySessionsQuery, IReadOnlyList<SessionResponse>>
{
    public async ValueTask<IReadOnlyList<SessionResponse>> Handle(
        ListMySessionsQuery query, CancellationToken cancellationToken)
    {
        var mine = (await campaigns.ListForMemberAsync(currentUser.Id, cancellationToken))
            .Where(campaign => policy.Can(campaign.Members, CampaignPermission.View))
            .ToList();

        if (mine.Count == 0)
        {
            return [];
        }

        var found = await sessions.ListByCampaignsAsync([.. mine.Select(campaign => campaign.Id)], cancellationToken);

        return await responses.CreateAsync([.. found.OrderBy(session => session.CreatedAt)], mine, cancellationToken);
    }
}
