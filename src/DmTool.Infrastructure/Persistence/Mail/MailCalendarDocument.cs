using DmTool.Application.Abstractions.Mail;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed record MailCalendarDocument(CalendarMethod Method, string Content);
