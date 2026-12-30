using System.Text.Json;
using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.Infrastructure.Persistence.Statblocks;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class ClientPluginVersionTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string OlderVersion = "0.0.1";
    private const string ApiOfThePlugin = "plugin";
    private const string Fields =
        "rulePlugin { version api } rulePluginNeedsClientUpdate";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(null, false, false)]
    [InlineData("1.14", true, false)]
    [InlineData(ApiOfThePlugin, false, false)]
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
            client.DefaultRequestHeaders.Add("X-Plugin-Api", header == ApiOfThePlugin ? ApiFactory.DndPluginApi : header);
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

    [Fact]
    public async Task ACharacterHasTheVersionOfTheServerAndANewStatblockThatOfTheClient()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await client.CreateCampaignAsync();
        var latest = await InstallOlderVersionAsync();
        client.DefaultRequestHeaders.Add("X-Plugin-Api", "1.0");

        var characterId = CharacterId.From(await client.CreateFinishedCharacterAsync(campaignId));
        var created = await client.GraphQLAsync(
            "mutation($input: CreateStatblockInput!) { createStatblock(input: $input) { statblock { id } } }",
            new { input = new { campaignId, name = "Guard", data = """{"cr":"2"}""" } });
        var statblockId = StatblockId.From(BookClient.ToGuid(
            created.GetProperty("data").GetProperty("createStatblock").GetProperty("statblock").GetProperty("id").GetString()!));

        var character = await factory.Database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName)
            .Find(document => document.Id == characterId)
            .SingleAsync(Token);
        var statblock = await factory.Database.GetCollection<StatblockDocument>(StatblockDocument.CollectionName)
            .Find(document => document.Id == statblockId)
            .SingleAsync(Token);
        Assert.Equal((latest, latest), (character.StateVersion, character.Calculation!.PluginVersion));
        Assert.NotNull(character.Calculation.ContentPacks);
        Assert.Equal(OlderVersion, statblock.StateVersion);
    }

    private async Task<string> InstallOlderVersionAsync()
    {
        var plugins = factory.Database.GetCollection<RulePluginDocument>(RulePluginDocument.CollectionName);
        var bundled = await plugins.Find(plugin => plugin.SystemId == "dnd-2024" && plugin.Version != OlderVersion)
            .SingleAsync(Token);
        var older = bundled with { Id = $"dnd-2024@{OlderVersion}", Version = OlderVersion, Api = "1.0" };
        await factory.ChangeRulesContentAsync(() => plugins.ReplaceOneAsync(
            plugin => plugin.Id == older.Id, older, new ReplaceOptions { IsUpsert = true }, Token));

        return bundled.Version;
    }
}
