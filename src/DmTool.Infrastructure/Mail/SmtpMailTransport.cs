using DmTool.Application.Abstractions.Mail;
using MailKit.Net.Smtp;
using Microsoft.Extensions.Logging;
using MimeKit;

namespace DmTool.Infrastructure.Mail;

internal sealed partial class SmtpMailTransport(MailConnection connection, ILogger<SmtpMailTransport> logger) : IMailTransport
{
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
        mime.Body = new BodyBuilder { TextBody = message.Text, HtmlBody = message.Html }.ToMessageBody();

        return mime;
    }

    [LoggerMessage(Level = LogLevel.Debug, Message = "Closing the SMTP connection failed after the mail was sent.")]
    private partial void LogDisconnectFailed(Exception exception);
}
