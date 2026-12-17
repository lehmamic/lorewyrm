using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using DmTool.IntegrationTests.Api;

namespace DmTool.IntegrationTests.Compendium;

internal static class McpClient
{
    public static async Task<JsonElement> CallToolAsync(this ApiFactory factory, string tool, object arguments)
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));

        var response = await client.PostAsJsonAsync(
            "/mcp",
            new { jsonrpc = "2.0", id = 1, method = "tools/call", @params = new { name = tool, arguments } },
            TestContext.Current.CancellationToken);
        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);

        Assert.True(response.IsSuccessStatusCode, body);
        var json = body.StartsWith('{') ? body : body.Split('\n').Single(line => line.StartsWith("data:", StringComparison.Ordinal))[5..];
        var result = JsonDocument.Parse(json).RootElement.GetProperty("result");
        Assert.False(result.TryGetProperty("isError", out var isError) && isError.GetBoolean(), body);

        return JsonDocument.Parse(result.GetProperty("content")[0].GetProperty("text").GetString()!).RootElement.Clone();
    }
}
