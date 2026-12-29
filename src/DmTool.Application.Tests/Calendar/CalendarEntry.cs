namespace DmTool.Application.Tests.Calendar;

// Reads the unfolded lines of an iCalendar file, by what stands before the first colon
internal sealed class CalendarEntry
{
    private readonly Dictionary<string, string> _values;

    private CalendarEntry(Dictionary<string, string> values) => _values = values;

    public string this[string name] => _values[name];

    public static CalendarEntry Parse(string file) =>
        new(file.Replace("\r\n ", string.Empty, StringComparison.Ordinal)
            .Split("\r\n", StringSplitOptions.RemoveEmptyEntries)
            .Select(line => line.Split(':', 2))
            .Where(parts => parts[0] is not ("BEGIN" or "END"))
            .ToDictionary(parts => parts[0], parts => parts[1], StringComparer.Ordinal));
}
