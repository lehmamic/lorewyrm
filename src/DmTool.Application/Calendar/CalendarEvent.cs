using DmTool.Application.Abstractions.Mail;
using NodaTime;

namespace DmTool.Application.Calendar;

internal sealed record CalendarEvent(
    string Uid,
    long Sequence,
    LocalDateTime Start,
    Period Length,
    string Summary,
    string Description,
    string Url,
    MailSender Organizer);
