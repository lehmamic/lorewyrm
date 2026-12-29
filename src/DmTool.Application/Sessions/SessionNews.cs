using DmTool.Domain.Invitations;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed record SessionNews(NotificationKind Kind, LocalDateTime? Date, LocalDateTime? FormerDate = null)
{
    public static SessionNews? Between(SessionSnapshot before, SessionSnapshot after, Instant now) =>
        after.KnownStatus switch
        {
            null => before.KnownStatus == SessionStatus.DatePoll
                ? new SessionNews(NotificationKind.SessionCancelled, Date: null)
                : CancelledDate(before, now),
            SessionStatus.Draft => CancelledDate(before, now),
            SessionStatus.DatePoll => Poll(before, after, now),
            SessionStatus.Scheduled when after.KnownDate is { } date => Dated(before, date, now),
            _ => null,
        };

    private static SessionNews? CancelledDate(SessionSnapshot before, Instant now) =>
        before.KnownStatus == SessionStatus.Scheduled
        && before.KnownDate is { } date
        && !IsOver(date, now)
            ? new SessionNews(NotificationKind.SessionCancelled, date)
            : null;

    private static SessionNews? Poll(SessionSnapshot before, SessionSnapshot after, Instant now)
    {
        var isKnown = before.KnownStatus == SessionStatus.DatePoll && before.ProposalIds.Overlaps(after.ProposalIds);
        var isCancelUndone = before.PollCancelledAt is { } cancelledAt
                             && MembershipLimits.CanUndo(cancelledAt, now)
                             && after.ProposalIds.IsSubsetOf(before.ProposalIds);

        return isKnown || isCancelUndone
            ? null
            : new SessionNews(NotificationKind.PollOpened, Date: null, before.KnownDate);
    }

    private static SessionNews? Dated(SessionSnapshot before, LocalDateTime date, Instant now) =>
        before switch
        {
            { KnownDate: { } known } when known == date => null,
            { KnownDate: { } known } when !IsOver(known, now) => new SessionNews(NotificationKind.SessionMoved, date, known),
            _ when IsOver(date, now) => null,
            { KnownDate: { } known } => new SessionNews(NotificationKind.SessionMoved, date, known),
            { Presence: SessionPresence.New } => new SessionNews(NotificationKind.SessionCreated, date),
            _ => new SessionNews(NotificationKind.DateFixed, date),
        };

    private static bool IsOver(LocalDateTime date, Instant now) => date.Date < now.InUtc().Date.PlusDays(-1);
}
