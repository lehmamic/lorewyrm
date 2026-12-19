using DmTool.Application.Exceptions;
using DmTool.Server.Mcp;
using NodaTime;

namespace DmTool.Server.Tests.Mcp;

public sealed class McpDatesTests
{
    [Theory]
    [InlineData("2026-12-04T19:30")]
    [InlineData("2026-12-04T19:30:00")]
    public void ReadsADateWithAndWithoutSeconds(string text) =>
        Assert.Equal(new LocalDateTime(2026, 12, 4, 19, 30), McpDates.Parse(text));

    [Theory]
    [InlineData("")]
    [InlineData("2026-12-04")]
    [InlineData("2026-12-04T19:30Z")]
    [InlineData("2026-02-30T19:30")]
    public void ExplainsTheFormatOfAnInvalidDate(string text)
    {
        var exception = Assert.Throws<InvalidInputException>(() => McpDates.Parse(text));

        Assert.Equal($"'{text}' is not a date and time. Write it like 2026-12-04T19:00, without a time zone.", exception.Message);
    }
}
