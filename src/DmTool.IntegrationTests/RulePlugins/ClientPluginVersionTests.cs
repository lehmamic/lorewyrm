using System.Text.Json;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.IntegrationTests.Api;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class ClientPluginVersionTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string OlderVersion = "0.0.1";
    private const string Fields =
        "rulePlugin { version api } rulePluginNeedsClientUpdate";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(null, false, false)]
    [InlineData("1.11", false, false)]
    [InlineData("1.0", true, false)]
    [InlineData("2.0", false, true)]
    public async Task ACampaignAndItsCharactersGetTheVersionTheClientCanRun(
        string? header, bool getsOlder, bool needsUpdate)
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await client.CreateCampaignAsync();
        var characterId = await client.StartCharacterAsync(campaignId);
        var latest = await InstallOlderVersionAsync();
        if (header is not null)
        {
            client.DefaultRequestHeaders.Add("X-Plugin-Api", header);
        }

        var result = await client.GraphQLAsync(
            $$"""
            query($campaignId: ID!, $characterId: ID!) {
              campaign(id: $campaignId) { {{Fields}} }
              character(id: $characterId) { {{Fields}} isCalculationOutdated }
            }
            """,
            new { campaignId, characterId });

        var data = result.GetProperty("data");
        foreach (var owner in new[] { data.GetProperty("campaign"), data.GetProperty("character") })
        {
            var plugin = owner.GetProperty("rulePlugin");
            Assert.Equal(needsUpdate, owner.GetProperty("rulePluginNeedsClientUpdate").GetBoolean());
            Assert.Equal(
                needsUpdate ? null : getsOlder ? OlderVersion : latest,
                plugin.ValueKind == JsonValueKind.Null ? null : plugin.GetProperty("version").GetString());
        }

        Assert.True(data.GetProperty("character").GetProperty("isCalculationOutdated").GetBoolean());
    }

    private async Task<string> InstallOlderVersionAsync()
    {
        var plugins = factory.Database.GetCollection<RulePluginDocument>(RulePluginDocument.CollectionName);
        var bundled = await plugins.Find(plugin => plugin.SystemId == "dnd-2024" && plugin.Version != OlderVersion)
            .SingleAsync(Token);
        var older = bundled with { Id = $"dnd-2024@{OlderVersion}", Version = OlderVersion, Api = "1.0" };
        await plugins.ReplaceOneAsync(
            plugin => plugin.Id == older.Id, older, new ReplaceOptions { IsUpsert = true }, Token);

        return bundled.Version;
    }
}
