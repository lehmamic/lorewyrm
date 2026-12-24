using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.Infrastructure.RuleEngine;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class RulePluginApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task InstallsTheBundledPluginsAtStart()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var result = await client.GraphQLAsync("{ rulePlugins { id systemId version api languages license } }");

        var plugin = result.GetProperty("data").GetProperty("rulePlugins").EnumerateArray()
            .Single(candidate => candidate.GetProperty("systemId").GetString() == "dnd-2024");
        Assert.Equal(ApiFactory.DndPluginApi, plugin.GetProperty("api").GetString());
        Assert.Equal($"dnd-2024@{plugin.GetProperty("version").GetString()}", plugin.GetProperty("id").GetString());
        Assert.Equal(["en", "de"], plugin.GetProperty("languages").EnumerateArray().Select(language => language.GetString()));
    }

    [Fact]
    public async Task InstallingTheBundlesAgainKeepsOneDocumentPerVersion()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        await client.GraphQLAsync("{ rulePlugins { id } }");
        var startup = factory.Services.GetServices<IHostedService>().OfType<RulePluginStartup>().Single();
        var plugins = factory.Database.GetCollection<RulePluginDocument>(RulePluginDocument.CollectionName);
        var before = await plugins.CountDocumentsAsync(plugin => plugin.SystemId == "dnd-2024", cancellationToken: Token);

        await startup.StartAsync(Token);
        await startup.StartAsync(Token);

        Assert.Equal(1, before);
        Assert.Equal(before, await plugins.CountDocumentsAsync(plugin => plugin.SystemId == "dnd-2024", cancellationToken: Token));
    }

    [Fact]
    public async Task ACampaignResolvesItsRulePlugin()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await client.CreateCampaignAsync();

        var result = await client.GraphQLAsync(
            """
            query($id: ID!) {
              campaign(id: $id) {
                ruleSystemMajor
                rulePlugin { id systemId version api manifest script pack }
                pendingRuleSystemUpgrade { fromVersion toVersion }
              }
            }
            """,
            new { id });

        var campaign = result.GetProperty("data").GetProperty("campaign");
        var plugin = campaign.GetProperty("rulePlugin");
        Assert.Equal(1, campaign.GetProperty("ruleSystemMajor").GetInt32());
        Assert.Equal("dnd-2024", plugin.GetProperty("systemId").GetString());
        Assert.Contains("definePlugin", plugin.GetProperty("script").GetString(), StringComparison.Ordinal);
        Assert.Equal("dnd-2024", JsonDocument.Parse(plugin.GetProperty("manifest").GetString()!).RootElement.GetProperty("id").GetString());
        Assert.True(JsonDocument.Parse(plugin.GetProperty("pack").GetString()!).RootElement.GetProperty("workflows").GetArrayLength() > 0);
        Assert.Equal(JsonValueKind.Null, campaign.GetProperty("pendingRuleSystemUpgrade").ValueKind);
    }

    [Fact]
    public async Task StrangersDoNotSeeTheRulePluginOfACampaign()
    {
        using var owner = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");
        var id = await owner.CreateCampaignAsync();

        var result = await stranger.GraphQLAsync("query($id: ID!) { campaign(id: $id) { rulePlugin { id } } }", new { id });

        Assert.Equal(JsonValueKind.Null, result.GetProperty("data").GetProperty("campaign").ValueKind);
    }
}
