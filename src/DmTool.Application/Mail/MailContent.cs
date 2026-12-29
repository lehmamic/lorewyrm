namespace DmTool.Application.Mail;

internal sealed record MailContent(
    MailLanguage Language,
    string Subject,
    string Heading,
    string Body,
    string ButtonLabel,
    string ButtonUrl,
    string LinkHint,
    string Footer,
    MailLink? Settings = null);
