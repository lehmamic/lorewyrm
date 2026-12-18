namespace DmTool.Application.Abstractions.Mail;

public interface IMailOutbox
{
    Task EnqueueAsync(MailMessage message, CancellationToken cancellationToken);
}
