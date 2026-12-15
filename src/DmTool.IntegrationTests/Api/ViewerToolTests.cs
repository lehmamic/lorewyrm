using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace DmTool.IntegrationTests.Api;

public sealed class ViewerToolTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task GetViewerReturnsTheSignedInUser()
    {
        var subject = Guid.NewGuid().ToString();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.SubjectHeader, subject);
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.NameHeader, "Ada");
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));

        var response = await client.PostAsJsonAsync(
            "/mcp",
            new
            {
                jsonrpc = "2.0",
                id = 1,
                method = "tools/call",
                @params = new { name = "get_viewer", arguments = new { } },
            },
            TestContext.Current.CancellationToken);
        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);

        Assert.True(response.IsSuccessStatusCode, body);
        Assert.Contains("Ada", body);
        Assert.Contains($"{subject}@example.com", body);
        Assert.DoesNotContain("\"isError\":true", body);
    }
}
