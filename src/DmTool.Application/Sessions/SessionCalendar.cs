using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Calendar;
using DmTool.Application.Mail;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Sessions;

internal static class SessionCalendar
{
    // A session has no end
    private static readonly Period Length = Period.FromHours(4);

    public static string? ForDownload(Session session, Campaign campaign, string link, MailSender sender, Instant now) =>
        session.Date is { } date ? CalendarFile.Publish(Event(session, date, campaign, link, sender), now) : null;

    public static MailCalendar? ForMail(
        SessionNews news, Session session, Campaign campaign, string link, MailSender sender, string recipient, Instant now)
    {
        var (method, date) = news switch
        {
            { Kind: NotificationKind.SessionCancelled } => (CalendarMethod.Cancel, news.Date ?? session.LastDate),
            { Kind: NotificationKind.PollOpened } => (CalendarMethod.Cancel, news.FormerDate),
            _ => (CalendarMethod.Request, news.Date),
        };

        if (date is not { } start)
        {
            return null;
        }

        var entry = Event(session, start, campaign, link, sender);

        return new MailCalendar(
            method,
            method == CalendarMethod.Cancel
                ? CalendarFile.Cancel(entry, recipient, now)
                : CalendarFile.Request(entry, recipient, now));
    }

    private static CalendarEvent Event(
        Session session, LocalDateTime start, Campaign campaign, string link, MailSender sender)
    {
        var title = MailText.SingleLine(session.Title);
        var campaignName = MailText.SingleLine(campaign.Name);

        return new CalendarEvent(
            $"{session.Id.Value}@lorewyrm",
            session.Version ?? 0,
            start,
            Length,
            $"{title} ({campaignName})",
            $"{campaignName}\n{link}",
            link,
            sender);
    }
}
