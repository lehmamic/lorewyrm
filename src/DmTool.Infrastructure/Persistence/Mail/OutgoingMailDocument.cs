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
    Instant NextAttemptAt)
{
    public const string CollectionName = "outgoingMails";

    public static OutgoingMailDocument From(MailMessage message, Instant now) =>
        new(Guid.CreateVersion7(), message.To, message.Subject, message.Text, message.Html, now, Attempts: 0, NextAttemptAt: now);

    public MailMessage ToMessage() => new(To, Subject, Text, Html);
}
