using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Sessions;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Notifications;

// Decided on every read, so that the news comes back by itself when the session is restored
public sealed class RetractedNotifications(
    INotificationRepository notifications,
    ISessionRepository sessions,
    SessionMailOptions options,
    ICurrentUser currentUser)
{
    public async Task<IReadOnlyList<NotificationId>> ListMineAsync(CancellationToken cancellationToken)
    {
        var bySession = (await notifications.ListForSessionsAsync(currentUser.Id, cancellationToken))
            .GroupBy(notification => notification.SessionId!.Value)
            .ToDictionary(news => news.Key, news => news.ToArray());
        var deletions = await sessions.FindDeletionsAsync(bySession.Keys, cancellationToken);

        return
        [
            .. bySession.SelectMany(news => deletions.TryGetValue(news.Key, out var deletion)
                ? deletion is { } deletedAt ? RetractedBy(deletedAt, news.Value) : []
                : news.Value.Select(notification => notification.Id)),
        ];
    }

    private IEnumerable<NotificationId> RetractedBy(Instant deletedAt, IReadOnlyList<Notification> news)
    {
        var cancellation = news
            .Where(notification => notification.Kind == NotificationKind.SessionCancelled)
            .MaxBy(notification => notification.CreatedAt);
        var isShown = cancellation is not null && WasKnown(deletedAt, news);

        return news.Select(notification => notification.Id).Where(id => !isShown || id != cancellation!.Id);
    }

    // Without other news, it has expired or the reader scheduled the session, so there is nothing to take back
    private bool WasKnown(Instant deletedAt, IReadOnlyList<Notification> news) =>
        news.Count == 1
        || news.Any(notification =>
            notification.ReadAt is not null || notification.CreatedAt + options.QuietPeriod <= deletedAt);
}
