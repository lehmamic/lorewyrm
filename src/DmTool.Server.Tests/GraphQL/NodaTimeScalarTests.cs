using System.Text.Json;
using DmTool.Server.GraphQL;
using HotChocolate;
using HotChocolate.Execution;
using Microsoft.Extensions.DependencyInjection;

namespace DmTool.Server.Tests.GraphQL;

public sealed class NodaTimeScalarTests
{
    [Fact]
    public async Task WritesNodaTimeValuesInTheWireFormat()
    {
        var data = await ExecuteAsync("{ instant localDate localTime localDateTime duration }");

        Assert.Equal("2026-12-15T18:30:00Z", data.GetProperty("instant").GetString());
        Assert.Equal("2026-12-15", data.GetProperty("localDate").GetString());
        Assert.Equal("19:00:00", data.GetProperty("localTime").GetString());
        Assert.Equal("2026-12-15T19:00:00", data.GetProperty("localDateTime").GetString());
        Assert.Equal("PT1H30M", data.GetProperty("duration").GetString());
    }

    [Theory]
    [InlineData("echoInstant", "2026-12-15T18:30:00Z", "2026-12-15T18:30:00Z")]
    [InlineData("echoInstant", "2026-12-15T19:30:00+01:00", "2026-12-15T18:30:00Z")]
    [InlineData("echoInstant", "2026-12-15T18:30:00.123Z", "2026-12-15T18:30:00.123Z")]
    [InlineData("echoLocalDate", "2026-12-15", "2026-12-15")]
    [InlineData("echoLocalTime", "19:00:00", "19:00:00")]
    [InlineData("echoLocalTime", "19:00:00.5", "19:00:00.5")]
    [InlineData("echoLocalDateTime", "2026-12-15T19:00:00", "2026-12-15T19:00:00")]
    [InlineData("echoLocalDateTime", "2026-12-15T19:00:00.123", "2026-12-15T19:00:00.123")]
    [InlineData("echoDuration", "PT1H30M", "PT1H30M")]
    [InlineData("echoDuration", "P1DT2H", "P1DT2H")]
    [InlineData("echoDuration", "-PT15M", "-PT15M")]
    public async Task ReadsTheWireFormatAsInput(string field, string input, string expected)
    {
        var data = await ExecuteAsync($"{{ {field}(value: \"{input}\") }}");

        Assert.Equal(expected, data.GetProperty(field).GetString());
    }

    [Theory]
    [InlineData("echoLocalTime", "19:00")]
    [InlineData("echoLocalDateTime", "2026-12-15T19:00")]
    [InlineData("echoInstant", "2026-12-15T18:30:00")]
    public async Task RejectsValuesWithoutTheRequiredParts(string field, string input)
    {
        var result = await ExecuteRawAsync($"{{ {field}(value: \"{input}\") }}");

        Assert.True(result.RootElement.TryGetProperty("errors", out _), result.RootElement.ToString());
    }

    private static async Task<JsonElement> ExecuteAsync(string query)
    {
        var result = await ExecuteRawAsync(query);

        Assert.False(result.RootElement.TryGetProperty("errors", out _), result.RootElement.ToString());

        return result.RootElement.GetProperty("data").Clone();
    }

    private static async Task<JsonDocument> ExecuteRawAsync(string query)
    {
        var executor = await new ServiceCollection()
            .AddGraphQLServer()
            .AddQueryType<NodaTimeScalarQuery>()
            .AddNodaTimeScalars()
            .BuildRequestExecutorAsync(cancellationToken: TestContext.Current.CancellationToken);

        var result = await executor.ExecuteAsync(query, TestContext.Current.CancellationToken);

        return JsonDocument.Parse(result.ToJson());
    }
}
