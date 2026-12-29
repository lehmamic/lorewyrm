using System.Text;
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
        using var mime = Transport.ToMime(new MailMessage("ada@example.org", "Grüezi", "Text", "<p>Html</p>"));

        Assert.Equal("\"Lorewyrm\" <noreply@lorewyrm.local>", mime.From.ToString());
        Assert.Equal("ada@example.org", Assert.Single(mime.To.Mailboxes).Address);
        Assert.Equal("Grüezi", mime.Subject);
        Assert.IsType<MultipartAlternative>(mime.Body);
        Assert.Equal("Text", mime.TextBody);
        Assert.Equal("<p>Html</p>", mime.HtmlBody);
    }

    [Theory]
    [InlineData(CalendarMethod.Request, "REQUEST")]
    [InlineData(CalendarMethod.Cancel, "CANCEL")]
    public async Task SendsACalendarEntryAsAnAlternativeAndAsAFile(CalendarMethod method, string name)
    {
        const string Entry = "BEGIN:VCALENDAR\r\nSUMMARY:Grüezi\r\nEND:VCALENDAR\r\n";
        using var mime = Transport.ToMime(
            new MailMessage("ada@example.org", "Hello", "Text", "<p>Html</p>", new MailCalendar(method, Entry)));
        using var stream = new MemoryStream();
        await mime.WriteToAsync(stream, TestContext.Current.CancellationToken);
        stream.Position = 0;
        using var received = await MimeMessage.LoadAsync(stream, TestContext.Current.CancellationToken);

        Assert.Equal(("Text", "<p>Html</p>"), (received.TextBody, received.HtmlBody));
        var mixed = Assert.IsType<Multipart>(received.Body);
        var invitation = Assert.IsType<TextPart>(Assert.IsType<MultipartAlternative>(mixed[0]).Last());
        Assert.Equal("text/calendar", invitation.ContentType.MimeType);
        Assert.Equal((name, "utf-8"), (invitation.ContentType.Parameters["method"], invitation.ContentType.Charset));
        Assert.Equal(Entry, Decoded(invitation));
        var file = Assert.IsType<MimePart>(Assert.Single(received.Attachments));
        Assert.Equal(("application/ics", "session.ics"), (file.ContentType.MimeType, file.FileName));
        Assert.Equal(Entry, Decoded(file));
    }

    private static SmtpMailTransport Transport { get; } = new(
        MailConnection.Parse("Endpoint=smtp://localhost:1025;From=noreply@lorewyrm.local"),
        NullLogger<SmtpMailTransport>.Instance);

    private static string Decoded(MimePart part)
    {
        using var content = new MemoryStream();
        part.Content!.DecodeTo(content);

        return Encoding.UTF8.GetString(content.ToArray());
    }
}
