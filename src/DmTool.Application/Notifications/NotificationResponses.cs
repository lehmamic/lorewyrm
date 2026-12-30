using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using DmTool.Application.Sessions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Application.Notifications;

public sealed class NotificationResponses(
    INotificationRepository notifications,
    ICampaignRepository campaigns,
    ISessionRepository sessions,
    ICharacterRepository characters,
    CharacterSecrets secrets,
    RetractedNotifications retracted,
    IUserRepository users,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
{
    public const int MaxCount = 40;

    // For clients from before the notification center: they show every unknown kind as a date that takes place
    public async Task<IReadOnlyList<NotificationResponse>> ListMineAsync(CancellationToken cancellationToken)
    {
        var newest = await notifications.ListNewestAsync(currentUser.Id, MaxCount, cancellationToken);
        CampaignId[] campaignIds = [.. newest.Select(notification => notification.CampaignId).Distinct()];
        var described = await DescribeAsync(
            newest, Visible(await campaigns.FindByIdsAsync(campaignIds, cancellationToken)), cancellationToken);

        return
        [
            .. described.Where(notification =>
                notification.Kind != NotificationKind.SessionCancelled && notification.Session is { IsDeleted: false }),
        ];
    }

    public async Task<NotificationCenterResponse> GetCenterAsync(int count, CancellationToken cancellationToken)
    {
        var visible = Visible(await campaigns.ListForMemberAsync(currentUser.Id, cancellationToken));
        var released = await secrets.FilterReleasedAsync(
            await notifications.ListForSecretsAsync(currentUser.Id, visible.Keys, cancellationToken),
            visible,
            policy,
            cancellationToken);
        var page = await notifications.ListInCampaignsAsync(
            currentUser.Id,
            visible.Keys,
            released,
            await retracted.ListMineAsync(cancellationToken),
            count,
            cancellationToken);

        return new NotificationCenterResponse(
            await DescribeAsync(page.Notifications, visible, cancellationToken), page.TotalCount, page.UnreadCount);
    }

    private Dictionary<CampaignId, Campaign> Visible(IEnumerable<Campaign> found) =>
        found.Where(campaign => !campaign.IsDeleted && policy.Can(campaign.Members, CampaignPermission.View))
            .ToDictionary(campaign => campaign.Id);

    private async Task<IReadOnlyList<NotificationResponse>> DescribeAsync(
        IReadOnlyList<Notification> found,
        Dictionary<CampaignId, Campaign> campaignsById,
        CancellationToken cancellationToken)
    {
        if (found.Count == 0)
        {
            return [];
        }

        SessionId[] sessionIds = [.. found.Select(notification => notification.SessionId).OfType<SessionId>().Distinct()];
        CharacterId[] characterIds =
            [.. found.Select(notification => notification.Secret?.CharacterId).OfType<CharacterId>().Distinct()];
        UserId[] actorIds = [.. found.Select(notification => notification.ActorId).Distinct()];
        var sessionsById = (await sessions.FindByIdsAsync(sessionIds, cancellationToken)).ToDictionary(session => session.Id);
        var charactersById = characterIds.Length == 0
            ? []
            : (await characters.FindByIdsAsync(characterIds, cancellationToken)).ToDictionary(character => character.Id);
        var actorsById = (await users.FindByIdsAsync(actorIds, cancellationToken)).ToDictionary(user => user.Id);

        return
        [
            .. found
                .Where(notification => campaignsById.ContainsKey(notification.CampaignId))
                .Select(notification => Describe(
                    notification,
                    campaignsById[notification.CampaignId],
                    notification.SessionId is { } session ? sessionsById.GetValueOrDefault(session) : null,
                    notification.Secret is { } secret ? charactersById.GetValueOrDefault(secret.CharacterId) : null,
                    actorsById.GetValueOrDefault(notification.ActorId)))
                .Where(notification => notification.Session is not null || notification.Character is not null),
        ];
    }

    private static NotificationResponse Describe(
        Notification notification, Campaign campaign, Session? session, Character? character, User? actor) =>
        new(
            notification.Id.Value,
            notification.Kind,
            new SessionReferenceResponse(campaign.Id.Value, campaign.Name),
            session is null ? null : new NotificationSessionResponse(session.Id.Value, session.Title, session.IsDeleted),
            character is null
                ? null
                : new NotificationCharacterResponse(character.Id.Value, character.Name, character.IsDeleted),
            actor?.DisplayName,
            notification.Date,
            notification.CreatedAt,
            notification.ReadAt);
}
