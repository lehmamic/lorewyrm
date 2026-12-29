using System.Text;
using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Calendar;
using NodaTime;

namespace DmTool.Application.Tests.Calendar;

public sealed class CalendarFileTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 8, 30);

    private static readonly CalendarEvent Entry = new(
        "1@lorewyrm", 3, new LocalDateTime(2026, 12, 4, 22, 0), Period.FromHours(4), "Session 1", "The Sunken Crown",
        "https://lorewyrm.example/s", new MailSender("Lorewyrm", "noreply@lorewyrm.example"));

    [Fact]
    public void ADownloadIsPublishedWithoutAttendeeInLocalTime() =>
        Assert.Equal(
            """
            BEGIN:VCALENDAR
            VERSION:2.0
            PRODID:-//Lorewyrm//Sessions//EN
            CALSCALE:GREGORIAN
            METHOD:PUBLISH
            BEGIN:VEVENT
            UID:1@lorewyrm
            SEQUENCE:3
            DTSTAMP:20261201T083000Z
            DTSTART:20261204T220000
            DTEND:20261205T020000
            SUMMARY:Session 1
            DESCRIPTION:The Sunken Crown
            URL:https://lorewyrm.example/s
            STATUS:CONFIRMED
            ORGANIZER;CN="Lorewyrm":mailto:noreply@lorewyrm.example
            END:VEVENT
            END:VCALENDAR

            """.ReplaceLineEndings("\r\n"),
            CalendarFile.Publish(Entry, Now));

    [Fact]
    public void FoldsLongLinesBetweenCharacters()
    {
        var summary = string.Concat(Enumerable.Repeat("Zürich 🐉 ", 20)).TrimEnd();
        var file = CalendarFile.Publish(Entry with { Summary = summary }, Now);

        Assert.All(file.Split("\r\n"), line => Assert.InRange(Encoding.UTF8.GetByteCount(line), 0, 75));
        Assert.DoesNotContain('\uFFFD', Encoding.UTF8.GetString(Encoding.UTF8.GetBytes(file)));
        Assert.Equal(summary, CalendarEntry.Parse(file)["SUMMARY"]);
    }

    [Fact]
    public void NoValueStartsALineOfItsOwn()
    {
        var file = CalendarFile.Request(
            Entry with { Summary = "Heist\r\nATTENDEE:mailto:x@example.com", Organizer = new MailSender("A\"\r\nB", null) },
            "mira@example.com\r\nX-EVIL:1",
            Now);

        Assert.DoesNotContain("\nATTENDEE:", file, StringComparison.Ordinal);
        Assert.DoesNotContain("\nX-EVIL", file, StringComparison.Ordinal);
        Assert.DoesNotContain("ORGANIZER", file, StringComparison.Ordinal);
    }
}
