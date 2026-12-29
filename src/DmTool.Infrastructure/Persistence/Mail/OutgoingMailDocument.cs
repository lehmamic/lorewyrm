using DmTool.Application.Abstractions.Mail;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed record OutgoingMailDocument(
    Guid Id,
    string To,
    string Subject,
    string Text,
    string Html,
    Instant CreatedAt,
    int Attempts,
    Instant NextAttemptAt,
    MailCalendarDocument? Calendar = null)
{
    public const string CollectionName = "outgoingMails";

    public static OutgoingMailDocument From(MailMessage message, Instant now) =>
        new(
            Guid.CreateVersion7(),
            message.To,
            message.Subject,
            message.Text,
            message.Html,
            now,
            Attempts: 0,
            NextAttemptAt: now,
            message.Calendar is { } calendar ? new MailCalendarDocument(calendar.Method, calendar.Content) : null);

    public MailMessage ToMessage() =>
        new(To, Subject, Text, Html, Calendar is { } calendar ? new MailCalendar(calendar.Method, calendar.Content) : null);
}
