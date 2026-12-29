using System.Text;
using DmTool.Application.Abstractions.Mail;
using MailKit.Net.Smtp;
using Microsoft.Extensions.Logging;
using MimeKit;
using MimeKit.Text;

namespace DmTool.Infrastructure.Mail;

internal sealed partial class SmtpMailTransport(MailConnection connection, ILogger<SmtpMailTransport> logger) : IMailTransport
{
    private const string CalendarFileName = "session.ics";

    public async Task SendAsync(MailMessage message, CancellationToken cancellationToken)
    {
        using var mime = ToMime(message);
        using var client = new SmtpClient();

        await client.ConnectAsync(connection.Host, connection.Port, connection.Security, cancellationToken);

        if (connection.UserName is not null)
        {
            await client.AuthenticateAsync(connection.UserName, connection.Password ?? string.Empty, cancellationToken);
        }

        await client.SendAsync(mime, cancellationToken);

        try
        {
            await client.DisconnectAsync(quit: true, cancellationToken);
        }
        catch (Exception exception)
        {
            // The server has accepted the mail, so a failure here must not cause a retry
            LogDisconnectFailed(exception);
        }
    }

    internal MimeMessage ToMime(MailMessage message)
    {
        var mime = new MimeMessage();
        mime.From.Add(new MailboxAddress(connection.FromName, connection.From));
        mime.To.Add(new MailboxAddress(string.Empty, message.To));
        mime.Subject = message.Subject;
        mime.Body = ToBody(message);

        return mime;
    }

    // Calendar programs offer the alternative as an event, everybody else finds the file
    private static MimeEntity ToBody(MailMessage message)
    {
        var alternatives = new MultipartAlternative
        {
            new TextPart(TextFormat.Plain) { Text = message.Text },
            new TextPart(TextFormat.Html) { Text = message.Html },
        };

        if (message.Calendar is not { } calendar)
        {
            return alternatives;
        }

        var method = calendar.Method.ToString().ToUpperInvariant();
        var invitation = new TextPart("calendar") { Text = calendar.Content, ContentTransferEncoding = ContentEncoding.Base64 };
        invitation.ContentType.Parameters.Add("method", method);
        alternatives.Add(invitation);

        return new Multipart("mixed")
        {
            alternatives,
            new MimePart("application", "ics")
            {
                Content = new MimeContent(new MemoryStream(Encoding.UTF8.GetBytes(calendar.Content))),
                ContentDisposition = new ContentDisposition(ContentDisposition.Attachment),
                ContentTransferEncoding = ContentEncoding.Base64,
                FileName = CalendarFileName,
            },
        };
    }

    [LoggerMessage(Level = LogLevel.Debug, Message = "Closing the SMTP connection failed after the mail was sent.")]
    private partial void LogDisconnectFailed(Exception exception);
}
