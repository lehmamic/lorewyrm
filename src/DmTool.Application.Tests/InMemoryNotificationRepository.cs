using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemoryNotificationRepository : INotificationRepository
{
    private readonly List<Notification> _notifications = [];

    public IReadOnlyList<Notification> All => _notifications;

    public bool IsBroken { get; set; }

    public Task<IReadOnlyList<Notification>> ListNewestAsync(
        UserId recipient, int count, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Notification>>([.. LiveOf(recipient).Take(count)]);

    public Task<NotificationPage> ListInCampaignsAsync(
        UserId recipient,
        IReadOnlyCollection<CampaignId> campaigns,
        IReadOnlyCollection<NotificationId> releasedSecrets,
        IReadOnlyCollection<NotificationId> retracted,
        int count,
        CancellationToken cancellationToken)
    {
        Notification[] found =
        [
            .. LiveOf(recipient).Where(notification => campaigns.Contains(notification.CampaignId)
                                                       && !retracted.Contains(notification.Id)
                                                       && (notification.Secret is null || releasedSecrets.Contains(notification.Id))),
        ];

        return Task.FromResult(new NotificationPage(
            [.. found.Take(count)], found.Length, found.Count(notification => notification.ReadAt is null)));
    }

    public Task<IReadOnlyList<Notification>> ListForSecretsAsync(
        UserId recipient, IReadOnlyCollection<CampaignId> campaigns, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Notification>>(
        [
            .. LiveOf(recipient).Where(notification =>
                notification.Secret is not null && campaigns.Contains(notification.CampaignId)),
        ]);

    public Task<IReadOnlyList<Notification>> ListForSessionsAsync(
        UserId recipient, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Notification>>(
            [.. _notifications.Where(found => found.RecipientId == recipient && found.Secret is null)]);

    public Task AddAsync(IReadOnlyCollection<Notification> notifications, CancellationToken cancellationToken)
    {
        if (IsBroken)
        {
            throw new InvalidOperationException("The store is down.");
        }

        _notifications.AddRange(notifications);
        return Task.CompletedTask;
    }

    public Task MarkReadAsync(
        UserId recipient,
        IReadOnlyCollection<NotificationId>? ids,
        SessionId? session,
        IReadOnlyCollection<NotificationId> except,
        Instant now,
        CancellationToken cancellationToken)
    {
        Change(
            LiveOf(recipient).Where(found => (ids is null || ids.Contains(found.Id))
                                             && !except.Contains(found.Id)
                                             && (session is null || found.SessionId == session)),
            found => Copy(found, now, found.DeletedAt));

        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<NotificationId>> DeleteAsync(
        UserId recipient,
        IReadOnlyCollection<NotificationId>? ids,
        IReadOnlyCollection<NotificationId> except,
        Instant now,
        CancellationToken cancellationToken) =>
        Task.FromResult(Change(
            LiveOf(recipient).Where(found => ids is null ? !except.Contains(found.Id) : ids.Contains(found.Id)),
            found => Copy(found, found.ReadAt, now)));

    public Task<IReadOnlyList<NotificationId>> RestoreAsync(
        UserId recipient, IReadOnlyCollection<NotificationId> ids, CancellationToken cancellationToken) =>
        Task.FromResult(Change(
            _notifications.Where(found => found.RecipientId == recipient && found.DeletedAt is not null && ids.Contains(found.Id)),
            found => Copy(found, found.ReadAt, deletedAt: null)));

    public Task RemoveCancellationsAsync(SessionId session, Instant since, CancellationToken cancellationToken)
    {
        _notifications.RemoveAll(found =>
            found.SessionId == session && found.Kind == NotificationKind.SessionCancelled && found.CreatedAt >= since);
        return Task.CompletedTask;
    }

    public Task RemoveForSecretsAsync(
        IReadOnlyCollection<CharacterSecretId> secrets, CancellationToken cancellationToken)
    {
        _notifications.RemoveAll(found => found.Secret is { } secret && secrets.Contains(secret.CharacterSecretId));
        return Task.CompletedTask;
    }

    private static Notification Copy(Notification found, Instant? readAt, Instant? deletedAt) =>
        new(
            found.Id, found.RecipientId, found.Kind, found.CampaignId, found.SessionId, found.ActorId, found.Date,
            found.CreatedAt, readAt, deletedAt, found.Secret);

    private IEnumerable<Notification> LiveOf(UserId recipient) =>
        _notifications.Where(notification => notification.RecipientId == recipient && notification.DeletedAt is null)
            .OrderByDescending(notification => notification.CreatedAt);

    private IReadOnlyList<NotificationId> Change(IEnumerable<Notification> found, Func<Notification, Notification> change)
    {
        Notification[] changed = [.. found];

        foreach (var notification in changed)
        {
            _notifications[_notifications.IndexOf(notification)] = change(notification);
        }

        return [.. changed.Select(notification => notification.Id)];
    }
}
