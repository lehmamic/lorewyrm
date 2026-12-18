using DmTool.Application.Abstractions.Mail;

namespace DmTool.Infrastructure.Mail;

internal interface IMailTransport
{
    Task SendAsync(MailMessage message, CancellationToken cancellationToken);
}
