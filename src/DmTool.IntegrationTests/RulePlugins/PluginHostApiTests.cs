using System.Text.Json;
using DmTool.IntegrationTests.Api;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class PluginHostApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task EveryoneReadsVersionsBuildAndPluginsWithoutThePacks()
    {
        using var anonymous = factory.CreateClient();
        using var user = factory.CreateClientFor(Guid.NewGuid().ToString());

        foreach (var client in new[] { anonymous, user })
        {
            var host = await GetAsync(client);

            Assert.Equal(["1.26"], host.GetProperty("apiVersions").EnumerateArray().Select(version => version.GetString()));
            Assert.NotEmpty(host.GetProperty("buildId").GetString()!);
            var plugin = host.GetProperty("plugins").EnumerateArray()
                .Single(candidate => candidate.GetProperty("systemId").GetString() == "dnd-2024");
            Assert.Equal(ApiFactory.DndPluginApi, plugin.GetProperty("api").GetString());
            Assert.NotEmpty(plugin.GetProperty("version").GetString()!);
            Assert.False(host.TryGetProperty("packs", out _));
        }
    }

    [Theory]
    [InlineData("administrator")]
    [InlineData("package-publisher")]
    public async Task AdministratorsAndPackagePublishersAlsoReadThePacks(string role)
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.RealmRoleHeader, role);

        var packs = (await GetAsync(client)).GetProperty("packs").EnumerateArray().ToList();

        Assert.NotEmpty(packs);
        Assert.All(packs, pack => Assert.NotEmpty(pack.GetProperty("version").GetString()!));
    }

    private static async Task<JsonElement> GetAsync(HttpClient client)
    {
        using var response = await client.GetAsync("/api/plugin-host", Token);
        Assert.True(response.IsSuccessStatusCode, response.StatusCode.ToString());
        Assert.True(response.Headers.CacheControl!.NoStore);

        return JsonDocument.Parse(await response.Content.ReadAsStringAsync(Token)).RootElement.Clone();
    }
}
