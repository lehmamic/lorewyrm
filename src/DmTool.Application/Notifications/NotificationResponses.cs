using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Sessions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Application.Notifications;

public sealed class NotificationResponses(
    INotificationRepository notifications,
    ICampaignRepository campaigns,
    ISessionRepository sessions,
    IUserRepository users,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
{
    public const int MaxCount = 40;

    public async Task<IReadOnlyList<NotificationResponse>> ListMineAsync(CancellationToken cancellationToken)
    {
        var newest = await notifications.ListNewestAsync(currentUser.Id, MaxCount, cancellationToken);

        if (newest.Count == 0)
        {
            return [];
        }

        CampaignId[] campaignIds = [.. newest.Select(notification => notification.CampaignId).Distinct()];
        SessionId[] sessionIds = [.. newest.Select(notification => notification.SessionId).Distinct()];
        UserId[] actorIds = [.. newest.Select(notification => notification.ActorId).Distinct()];

        var campaignsById = (await campaigns.FindByIdsAsync(campaignIds, cancellationToken))
            .Where(campaign => !campaign.IsDeleted && policy.Can(campaign.Members, CampaignPermission.View))
            .ToDictionary(campaign => campaign.Id);
        var sessionsById = (await sessions.FindByIdsAsync(sessionIds, cancellationToken))
            .Where(session => !session.IsDeleted)
            .ToDictionary(session => session.Id);
        var actorsById = (await users.FindByIdsAsync(actorIds, cancellationToken)).ToDictionary(user => user.Id);

        return
        [
            .. newest
                .Where(notification => campaignsById.ContainsKey(notification.CampaignId)
                                       && sessionsById.ContainsKey(notification.SessionId))
                .Select(notification => new NotificationResponse(
                    notification.Id.Value,
                    notification.Kind,
                    new SessionReferenceResponse(
                        notification.CampaignId.Value, campaignsById[notification.CampaignId].Name),
                    new SessionReferenceResponse(
                        notification.SessionId.Value, sessionsById[notification.SessionId].Title),
                    actorsById.GetValueOrDefault(notification.ActorId)?.DisplayName,
                    notification.Date,
                    notification.CreatedAt,
                    notification.ReadAt)),
        ];
    }
}
