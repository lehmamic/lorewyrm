using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface INotificationRepository
{
    Task<IReadOnlyList<Notification>> ListNewestAsync(UserId recipient, int count, CancellationToken cancellationToken);

    Task<NotificationPage> ListInCampaignsAsync(
        UserId recipient,
        IReadOnlyCollection<CampaignId> campaigns,
        IReadOnlyCollection<NotificationId> releasedSecrets,
        IReadOnlyCollection<NotificationId> retracted,
        int count,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Notification>> ListForSecretsAsync(
        UserId recipient, IReadOnlyCollection<CampaignId> campaigns, CancellationToken cancellationToken);

    // With those that the recipient has deleted
    Task<IReadOnlyList<Notification>> ListForSessionsAsync(UserId recipient, CancellationToken cancellationToken);

    Task AddAsync(IReadOnlyCollection<Notification> notifications, CancellationToken cancellationToken);

    Task MarkReadAsync(
        UserId recipient,
        IReadOnlyCollection<NotificationId>? ids,
        SessionId? session,
        IReadOnlyCollection<NotificationId> except,
        Instant now,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<NotificationId>> DeleteAsync(
        UserId recipient,
        IReadOnlyCollection<NotificationId>? ids,
        IReadOnlyCollection<NotificationId> except,
        Instant now,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<NotificationId>> RestoreAsync(
        UserId recipient, IReadOnlyCollection<NotificationId> ids, CancellationToken cancellationToken);

    Task RemoveCancellationsAsync(SessionId session, Instant since, CancellationToken cancellationToken);

    Task RemoveForSecretsAsync(IReadOnlyCollection<CharacterSecretId> secrets, CancellationToken cancellationToken);
}
