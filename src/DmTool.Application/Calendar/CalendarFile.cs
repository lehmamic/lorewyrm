using System.Globalization;
using System.Text;
using DmTool.Application.Abstractions.Mail;
using NodaTime;
using NodaTime.Text;

namespace DmTool.Application.Calendar;

// RFC 5545, with the methods of RFC 5546
internal static class CalendarFile
{
    private const int MaxLineBytes = 75;

    // Without a zone, so that every calendar reads it as local time
    private static readonly LocalDateTimePattern LocalTime =
        LocalDateTimePattern.CreateWithInvariantCulture("yyyyMMdd'T'HHmmss");

    private static readonly InstantPattern UtcTime =
        InstantPattern.CreateWithInvariantCulture("yyyyMMdd'T'HHmmss'Z'");

    public static string Publish(CalendarEvent entry, Instant now) =>
        Write(CalendarMethod.Publish, entry, attendee: null, now);

    public static string Request(CalendarEvent entry, string attendee, Instant now) =>
        Write(CalendarMethod.Request, entry, attendee, now);

    public static string Cancel(CalendarEvent entry, string attendee, Instant now) =>
        Write(CalendarMethod.Cancel, entry, attendee, now);

    private static string Write(CalendarMethod method, CalendarEvent entry, string? attendee, Instant now)
    {
        string?[] lines =
        [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//Lorewyrm//Sessions//EN",
            "CALSCALE:GREGORIAN",
            $"METHOD:{method.ToString().ToUpperInvariant()}",
            "BEGIN:VEVENT",
            $"UID:{entry.Uid}",
            $"SEQUENCE:{entry.Sequence.ToString(CultureInfo.InvariantCulture)}",
            $"DTSTAMP:{UtcTime.Format(now)}",
            $"DTSTART:{LocalTime.Format(entry.Start)}",
            $"DTEND:{LocalTime.Format(entry.Start + entry.Length)}",
            $"SUMMARY:{Escape(entry.Summary)}",
            $"DESCRIPTION:{Escape(entry.Description)}",
            $"URL:{entry.Url}",
            $"STATUS:{(method == CalendarMethod.Cancel ? "CANCELLED" : "CONFIRMED")}",
            entry.Organizer.Address is { } organizer
                ? $"ORGANIZER;CN=\"{entry.Organizer.Name.Replace("\"", string.Empty, StringComparison.Ordinal)}\":mailto:{organizer}"
                : null,
            // Already accepted, because nobody answers through the calendar
            attendee is null ? null : $"ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;RSVP=FALSE:mailto:{attendee}",
            "END:VEVENT",
            "END:VCALENDAR",
        ];

        var file = new StringBuilder();
        foreach (var line in lines.OfType<string>())
        {
            AppendFolded(file, line);
        }

        return file.ToString();
    }

    private static string Escape(string text) =>
        text.Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace(";", "\\;", StringComparison.Ordinal)
            .Replace(",", "\\,", StringComparison.Ordinal)
            .Replace("\n", "\\n", StringComparison.Ordinal);

    private static void AppendFolded(StringBuilder file, string line)
    {
        var bytes = 0;

        foreach (var rune in line.EnumerateRunes().Where(rune => !Rune.IsControl(rune)))
        {
            if (bytes + rune.Utf8SequenceLength > MaxLineBytes)
            {
                file.Append("\r\n ");
                bytes = 1;
            }

            file.Append(rune.ToString());
            bytes += rune.Utf8SequenceLength;
        }

        file.Append("\r\n");
    }
}
