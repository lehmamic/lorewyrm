using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpSceneLinkTests(SharedApi factory)
{
    [Fact]
    public async Task EncounterToolsTakeOneSceneOrSeveral()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var campaignId = BookClient.ToGuid(await client.CreateCampaignAsync());
        var bridge = await CreateAsync(client, campaignId, "The bridge", "Scene");
        var cellar = await CreateAsync(client, campaignId, "The cellar", "Scene");

        var created = await client.CallToolAsync(
            "create_encounter", new { campaignId, title = "Ambush", sceneIds = new[] { bridge, cellar } });
        var encounterId = created.GetProperty("id").GetGuid();
        Assert.Equal([bridge, cellar], Scenes(created));
        Assert.Equal(bridge, created.GetProperty("scene").GetProperty("id").GetGuid());

        Assert.Equal(
            [cellar], Scenes(await client.CallToolAsync("link_encounter_to_scene", new { encounterId, sceneId = cellar })));
        Assert.Equal(
            [cellar, bridge],
            Scenes(await client.CallToolAsync("link_encounter_to_scene", new { encounterId, sceneIds = new[] { cellar, bridge } })));
        var overview = await client.CallToolAsync("get_campaign_overview", new { campaignId });
        var listed = overview.GetProperty("encounters")[0];
        Assert.Equal(cellar, listed.GetProperty("sceneId").GetGuid());
        Assert.Equal([cellar, bridge], listed.GetProperty("sceneIds").EnumerateArray().Select(id => id.GetGuid()));

        var (isError, text) = await client.TryCallToolAsync(
            "link_encounter_to_scene", new { encounterId, sceneId = cellar, sceneIds = new[] { bridge } });
        Assert.True(isError && text.Contains("not both", StringComparison.Ordinal), text);
        Assert.Empty(Scenes(await client.CallToolAsync("link_encounter_to_scene", new { encounterId })));
    }

    [Fact]
    public async Task NpcToolsAssignForGoodOrForOneSession()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var campaignId = BookClient.ToGuid(await client.CreateCampaignAsync());
        var scene = await CreateAsync(client, campaignId, "The bridge", "Scene");
        var vex = await CreateAsync(client, campaignId, "Vex", "Person");
        var sessionId = (await client.CallToolAsync("create_session", new { campaignId, title = "One" })).GetProperty("id").GetGuid();

        await client.CallToolAsync("set_article_npc", new { articleId = scene, npcId = vex });
        var run = (await client.CallToolAsync("set_session_npc", new { sessionId, sceneId = scene, npcId = vex })).GetProperty("run");

        var assigned = Assert.Single(
            (await client.CallToolAsync("list_assigned_npcs", new { articleId = scene })).EnumerateArray());
        Assert.Equal((vex, scene), (assigned.GetProperty("npcId").GetGuid(), assigned.GetProperty("sourceId").GetGuid()));
        Assert.Equal(vex, Assert.Single(run.GetProperty("npcs").EnumerateArray()).GetProperty("npcId").GetGuid());
        await client.CallToolAsync("set_article_npc", new { articleId = scene, npcId = vex, isAssigned = false });
        Assert.Empty((await client.CallToolAsync("list_assigned_npcs", new { articleId = scene })).EnumerateArray());
    }

    private static async Task<Guid> CreateAsync(HttpClient client, Guid campaignId, string name, string category) =>
        (await client.CallToolAsync("create_article", new { campaignId, name, category })).GetProperty("id").GetGuid();

    private static Guid[] Scenes(JsonElement encounter) =>
        [.. encounter.GetProperty("scenes").EnumerateArray().Select(scene => scene.GetProperty("id").GetGuid())];
}
