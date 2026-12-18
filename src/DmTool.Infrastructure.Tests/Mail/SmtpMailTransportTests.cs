using DmTool.Application.Abstractions.Mail;
using DmTool.Infrastructure.Mail;
using Microsoft.Extensions.Logging.Abstractions;
using MimeKit;

namespace DmTool.Infrastructure.Tests.Mail;

public sealed class SmtpMailTransportTests
{
    [Fact]
    public void SendsTextAndHtmlAsAlternatives()
    {
        var transport = new SmtpMailTransport(
            MailConnection.Parse("Endpoint=smtp://localhost:1025;From=noreply@lorewyrm.local"),
            NullLogger<SmtpMailTransport>.Instance);

        using var mime = transport.ToMime(new MailMessage("ada@example.org", "Grüezi", "Text", "<p>Html</p>"));

        Assert.Equal("\"Lorewyrm\" <noreply@lorewyrm.local>", mime.From.ToString());
        Assert.Equal("ada@example.org", Assert.Single(mime.To.Mailboxes).Address);
        Assert.Equal("Grüezi", mime.Subject);
        Assert.IsType<MultipartAlternative>(mime.Body);
        Assert.Equal("Text", mime.TextBody);
        Assert.Equal("<p>Html</p>", mime.HtmlBody);
    }
}
