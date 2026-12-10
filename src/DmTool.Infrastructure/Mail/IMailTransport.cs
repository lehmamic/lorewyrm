namespace DmTool.Infrastructure.Mail;

internal interface IMailTransport
{
    Task SendAsync(OutgoingMail mail, CancellationToken cancellationToken);
}
