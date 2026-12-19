using DmTool.Application.Exceptions;
using NodaTime;
using NodaTime.Text;

namespace DmTool.Server.Mcp;

internal static class McpDates
{
    public const string Hint = "in the local time of the group, e.g. 2026-12-04T19:00";

    private static readonly LocalDateTimePattern[] Patterns =
    [
        LocalDateTimePattern.CreateWithInvariantCulture("uuuu'-'MM'-'dd'T'HH':'mm"),
        LocalDateTimePattern.ExtendedIso,
    ];

    public static LocalDateTime Parse(string text)
    {
        foreach (var pattern in Patterns)
        {
            if (pattern.Parse(text).TryGetValue(default, out var date))
            {
                return date;
            }
        }

        throw new InvalidInputException($"'{text}' is not a date and time. Write it like 2026-12-04T19:00, without a time zone.");
    }
}
