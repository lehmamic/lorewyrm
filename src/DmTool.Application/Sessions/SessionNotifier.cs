using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed partial class SessionNotifier(
    INotificationRepository notifications,
    ISessionMailQueue mails,
    SessionMailOptions options,
    ICurrentUser currentUser,
    IClock clock,
    ILogger<SessionNotifier> logger)
{
    // The session is already saved, so neither a failure nor a disconnected client may stop its news
    public async Task NotifyAsync(SessionSnapshot before, Session session, Campaign campaign, Instant? restoredFrom = null)
    {
        var now = clock.GetCurrentInstant();
        var after = SessionSnapshot.Of(session);
        var news = SessionNews.Between(before, after, now);
        UserId[] others = [.. Others(campaign.Members.Roles.Keys)];

        try
        {
            if (restoredFrom is { } deletedAt && now < deletedAt + options.QuietPeriod)
            {
                await notifications.RemoveCancellationsAsync(session.Id, deletedAt, CancellationToken.None);
            }
            else
            {
                await SaveAsync(
                [
                    .. news is null
                        ? Proposed(before, session, campaign, now)
                        : others.Select(recipient => Create(recipient, news.Kind, session, news.Date, now)),
                ]);
            }
        }
        catch (Exception exception)
        {
            LogNotificationsFailed(logger, exception, session.Id.Value);
        }

        if (after.HasScheduleOf(before))
        {
            return;
        }

        try
        {
            await QueueMailsAsync(session.Id, before, news, others, now + options.QuietPeriod);
        }
        catch (Exception exception)
        {
            LogMailsFailed(logger, exception, session.Id.Value);
        }
    }

    private async Task SaveAsync(IReadOnlyCollection<Notification> created)
    {
        if (created.Count > 0)
        {
            await notifications.AddAsync(created, CancellationToken.None);
        }
    }

    private async Task QueueMailsAsync(
        SessionId session, SessionSnapshot before, SessionNews? news, IReadOnlyCollection<UserId> others, Instant dueAt)
    {
        await mails.RemoveAsync(session, currentUser.Id, CancellationToken.None);

        if (news is null)
        {
            await mails.PostponeAsync(session, dueAt, CancellationToken.None);
        }
        else if (others.Count > 0)
        {
            await mails.AddAsync(session, others, before, dueAt, CancellationToken.None);
        }
    }

    private IEnumerable<Notification> Proposed(SessionSnapshot before, Session session, Campaign campaign, Instant now) =>
        session.LiveProposals
            .Where(proposal => proposal.ProposedBy is not null && !before.ProposalIds.Contains(proposal.Id))
            .SelectMany(proposal => Others(campaign.Members.GameMasters)
                .Select(recipient => Create(recipient, NotificationKind.DateProposed, session, proposal.Date, now)));

    private IEnumerable<UserId> Others(IEnumerable<UserId> recipients) =>
        recipients.Where(recipient => recipient != currentUser.Id);

    private Notification Create(
        UserId recipient, NotificationKind kind, Session session, LocalDateTime? date, Instant now) =>
        Notification.Create(recipient, kind, session, currentUser.Id, date, now);

    [LoggerMessage(Level = LogLevel.Error, Message = "The notifications for session {SessionId} could not be saved.")]
    private static partial void LogNotificationsFailed(ILogger logger, Exception exception, Guid sessionId);

    [LoggerMessage(Level = LogLevel.Error, Message = "The mails for session {SessionId} could not be queued.")]
    private static partial void LogMailsFailed(ILogger logger, Exception exception, Guid sessionId);
}
