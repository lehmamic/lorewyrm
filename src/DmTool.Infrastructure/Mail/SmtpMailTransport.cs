using MailKit.Net.Smtp;
using Microsoft.Extensions.Options;
using MimeKit;

namespace DmTool.Infrastructure.Mail;

internal sealed class SmtpMailTransport(IOptions<MailOptions> options) : IMailTransport
{
    public async Task SendAsync(OutgoingMail mail, CancellationToken cancellationToken)
    {
        var connection = MailConnection.Parse(options.Value.ConnectionString);

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(connection.FromName, connection.From));
        message.To.Add(MailboxAddress.Parse(mail.To));
        message.Subject = mail.Subject;
        message.Body = new TextPart("plain") { Text = mail.Body };

        using var client = new SmtpClient();

        await client.ConnectAsync(connection.Host, connection.Port, connection.Security, cancellationToken);

        if (connection.UserName is not null)
        {
            await client.AuthenticateAsync(connection.UserName, connection.Password ?? string.Empty, cancellationToken);
        }

        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(quit: true, cancellationToken);
    }
}
