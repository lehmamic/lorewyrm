namespace DmTool.Application.Abstractions.Mail;

public sealed record MailMessage(string To, string Subject, string Text, string Html, MailCalendar? Calendar = null);
