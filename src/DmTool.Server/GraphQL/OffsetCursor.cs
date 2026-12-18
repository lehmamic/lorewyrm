using System.Globalization;
using System.Text;
using DmTool.Application.Exceptions;
using HotChocolate.Types.Pagination;

namespace DmTool.Server.GraphQL;

internal static class OffsetCursor
{
    public static int StartAfter(string? cursor) => cursor is null ? 0 : Parse(cursor) + 1;

    public static Connection<T> ToConnection<T>(IEnumerable<T> items, int offset, bool hasNextPage, int totalCount)
    {
        var edges = items.Select((item, index) => new Edge<T>(item, Format(offset + index))).ToArray();

        return new Connection<T>(
            edges,
            new ConnectionPageInfo(hasNextPage, offset > 0, edges.FirstOrDefault()?.Cursor, edges.LastOrDefault()?.Cursor),
            totalCount);
    }

    private static string Format(int offset) =>
        Convert.ToBase64String(Encoding.UTF8.GetBytes(offset.ToString(CultureInfo.InvariantCulture)));

    private static int Parse(string cursor)
    {
        try
        {
            var text = Encoding.UTF8.GetString(Convert.FromBase64String(cursor));
            return int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out var offset)
                ? offset
                : throw new InvalidInputException("The cursor is invalid.");
        }
        catch (FormatException)
        {
            throw new InvalidInputException("The cursor is invalid.");
        }
    }
}
