using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using DmTool.Infrastructure.Persistence.Users;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Api;

public sealed class UserProvisioningTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheFirstAuthenticatedRequestCreatesTheUser()
    {
        var subject = Guid.NewGuid().ToString();

        var viewer = await QueryViewerAsync(subject, "Ada");

        var stored = await Users().Find(user => user.Subject == subject).SingleAsync(Token);
        Assert.Equal(stored.Id.Value.ToString(), viewer.GetProperty("id").GetString());
        Assert.Equal("Ada", viewer.GetProperty("displayName").GetString());
        Assert.Equal($"{subject}@example.com", viewer.GetProperty("email").GetString());
    }

    [Fact]
    public async Task LaterRequestsReuseTheUserAndTakeOverAChangedName()
    {
        var subject = Guid.NewGuid().ToString();

        var first = await QueryViewerAsync(subject, "Ada");
        var second = await QueryViewerAsync(subject, "Ada King");

        Assert.Equal(first.GetProperty("id").GetString(), second.GetProperty("id").GetString());
        Assert.Equal("Ada King", second.GetProperty("displayName").GetString());
        Assert.Equal(1, await Users().CountDocumentsAsync(user => user.Subject == subject, cancellationToken: Token));
    }

    [Fact]
    public async Task ConcurrentFirstRequestsCreateOneUser()
    {
        var subject = Guid.NewGuid().ToString();

        var viewers = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => QueryViewerAsync(subject, "Ada")));

        Assert.Single(viewers.Select(viewer => viewer.GetProperty("id").GetString()).Distinct());
        Assert.Equal(1, await Users().CountDocumentsAsync(user => user.Subject == subject, cancellationToken: Token));
    }

    [Fact]
    public async Task AnonymousRequestsAreRejected()
    {
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/graphql", new { query = "{ viewer { id } }" }, Token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private async Task<JsonElement> QueryViewerAsync(string subject, string name)
    {
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.SubjectHeader, subject);
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.NameHeader, name);

        var response = await client.PostAsJsonAsync("/graphql", new { query = "{ viewer { id displayName email } }" }, Token);
        var body = await response.Content.ReadAsStringAsync(Token);

        Assert.True(response.IsSuccessStatusCode, body);
        var root = JsonDocument.Parse(body).RootElement;
        Assert.False(root.TryGetProperty("errors", out _), body);

        return root.GetProperty("data").GetProperty("viewer").Clone();
    }

    private IMongoCollection<UserDocument> Users() =>
        factory.Database.GetCollection<UserDocument>(UserDocument.CollectionName);
}
