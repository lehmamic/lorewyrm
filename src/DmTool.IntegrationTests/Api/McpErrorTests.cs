using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace DmTool.IntegrationTests.Api;

public sealed class McpErrorTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task GetCampaignOfAStrangerIsNotFound()
    {
        using var owner = McpClient(factory.CreateClientFor(Guid.NewGuid().ToString()));
        using var stranger = McpClient(factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve"));
        var worldId = await CreateWorldAsync(owner);
        var campaignId = Id(await CallToolAsync(
            owner, "create_campaign", new { worldId, name = "The Sunken Crown", ruleSystemId = "dnd-2024" }));

        var result = await CallToolAsync(stranger, "get_campaign", new { campaignId });

        Assert.True(result.GetProperty("isError").GetBoolean(), result.ToString());
        Assert.EndsWith(": Not found: The campaign was not found.", Text(result));
    }

    [Fact]
    public async Task CreateCampaignWithAPlannedRuleSystemReturnsTheDomainMessage()
    {
        using var client = McpClient(factory.CreateClientFor(Guid.NewGuid().ToString()));
        var worldId = await CreateWorldAsync(client);

        var result = await CallToolAsync(
            client, "create_campaign", new { worldId, name = "Whiskers", ruleSystemId = "mausritter" });

        Assert.True(result.GetProperty("isError").GetBoolean(), result.ToString());
        Assert.EndsWith(": The rule system 'Mausritter' is not available yet.", Text(result));
    }

    [Fact]
    public async Task CreateCampaignWithANumericColourIsRejected()
    {
        using var client = McpClient(factory.CreateClientFor(Guid.NewGuid().ToString()));
        var worldId = await CreateWorldAsync(client);

        var result = await CallToolAsync(
            client, "create_campaign", new { worldId, name = "Whiskers", ruleSystemId = "dnd-2024", color = 42 });

        Assert.True(result.GetProperty("isError").GetBoolean(), result.ToString());
    }

    private static HttpClient McpClient(HttpClient client)
    {
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));
        return client;
    }

    private static async Task<JsonElement> CallToolAsync(HttpClient client, string name, object arguments)
    {
        var response = await client.PostAsJsonAsync(
            "/mcp",
            new { jsonrpc = "2.0", id = 1, method = "tools/call", @params = new { name, arguments } },
            Token);
        var body = await response.Content.ReadAsStringAsync(Token);
        Assert.True(response.IsSuccessStatusCode, body);

        var json = body.Split('\n').FirstOrDefault(line => line.StartsWith("data:", StringComparison.Ordinal))?[5..] ?? body;
        using var document = JsonDocument.Parse(json);
        return document.RootElement.GetProperty("result").Clone();
    }

    private static string? Text(JsonElement result) => result.GetProperty("content")[0].GetProperty("text").GetString();

    private static async Task<string?> CreateWorldAsync(HttpClient client)
    {
        var world = await CallToolAsync(client, "create_world", new { kind = "Own", name = "Aerthos" });
        Assert.False(world.TryGetProperty("isError", out var isError) && isError.GetBoolean(), world.ToString());
        return Id(world);
    }

    private static string? Id(JsonElement result) =>
        JsonDocument.Parse(Text(result)!).RootElement.GetProperty("id").GetString();
}
