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
        return await client.CallToolAsync(tool, arguments);
    }

    public static async Task<JsonElement> CallToolAsync(this HttpClient client, string tool, object arguments)
    {
        var (isError, text) = await client.TryCallToolAsync(tool, arguments);
        Assert.False(isError, text);

        return JsonDocument.Parse(text).RootElement.Clone();
    }

    public static async Task<(bool IsError, string Text)> TryCallToolAsync(this HttpClient client, string tool, object arguments)
    {
        var result = await client.McpAsync("tools/call", new { name = tool, arguments });

        return (
            result.TryGetProperty("isError", out var isError) && isError.GetBoolean(),
            result.GetProperty("content")[0].GetProperty("text").GetString()!);
    }

    public static async Task<JsonElement> McpAsync(this HttpClient client, string method, object parameters)
    {
        using var response = await client.PostMcpAsync(method, parameters);
        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);

        Assert.True(response.IsSuccessStatusCode, body);
        var json = body.StartsWith('{') ? body : body.Split('\n').Single(line => line.StartsWith("data:", StringComparison.Ordinal))[5..];

        return JsonDocument.Parse(json).RootElement.GetProperty("result").Clone();
    }

    public static async Task<HttpResponseMessage> PostMcpAsync(this HttpClient client, string method, object parameters)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/mcp")
        {
            Content = JsonContent.Create(new { jsonrpc = "2.0", id = 1, method, @params = parameters }),
        };
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));

        return await client.SendAsync(request, TestContext.Current.CancellationToken);
    }
}
