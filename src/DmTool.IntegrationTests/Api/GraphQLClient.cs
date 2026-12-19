using System.Net.Http.Json;
using System.Text.Json;

namespace DmTool.IntegrationTests.Api;

internal static class GraphQLClient
{
    public static HttpClient CreateClientFor(this ApiFactory factory, string subject, string name = "Ada")
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.SubjectHeader, subject);
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.NameHeader, name);
        return client;
    }

    public static HttpClient CreateAdministratorClient(this ApiFactory factory, string? subject = null)
    {
        var client = factory.CreateClientFor(subject ?? Guid.NewGuid().ToString(), "Admin");
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.RealmRoleHeader, "administrator");
        return client;
    }

    public static async Task<JsonElement> GraphQLAsync(
        this HttpClient client, string query, object? variables = null, bool allowErrors = false)
    {
        var token = TestContext.Current.CancellationToken;
        var response = await client.PostAsJsonAsync("/graphql", new { query, variables }, token);
        var body = await response.Content.ReadAsStringAsync(token);

        Assert.True(response.IsSuccessStatusCode, body);
        var root = JsonDocument.Parse(body).RootElement;

        if (!allowErrors)
        {
            Assert.False(root.TryGetProperty("errors", out _), body);
        }

        return root.Clone();
    }
}
