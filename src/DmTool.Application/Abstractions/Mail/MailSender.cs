namespace DmTool.Application.Abstractions.Mail;

// Without a mail connection there is no address
public sealed record MailSender(string Name, string? Address);
