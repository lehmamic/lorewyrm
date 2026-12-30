using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpCharacterPermissionTests(SharedApi factory) : IAsyncLifetime
{
    private readonly HttpClient _gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
    private readonly HttpClient _player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
    private readonly HttpClient _other = factory.CreateClientFor(Guid.NewGuid().ToString(), "Ida");
    private readonly HttpClient _stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");

    private Guid _campaignId;
    private Guid _finished;
    private Guid _unfinished;

    public async ValueTask InitializeAsync()
    {
        var campaign = await _gameMaster.CreateCampaignAsync();
        _campaignId = BookClient.ToGuid(campaign);
        await factory.JoinAsync(campaign, _player);
        await factory.JoinAsync(campaign, _other);
        _finished = await _player.CreateFinishedCharacterAsync(campaign);
        _unfinished = (await _player.ToolAsync("create_campaign_character", new { campaignId = _campaignId }))
            .GetProperty("characterId").GetGuid();
    }

    public ValueTask DisposeAsync()
    {
        _gameMaster.Dispose();
        _player.Dispose();
        _other.Dispose();
        _stranger.Dispose();
        return ValueTask.CompletedTask;
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task AStrangerIsRefusedByEveryToolAndAnotherPlayerOnlyReadsTheFinishedCharacter(bool isMember)
    {
        var client = isMember ? _other : _stranger;
        (string Tool, object Arguments)[] calls =
        [
            ("list_character_workflows", new { characterId = _finished }),
            ("start_character_workflow", new { characterId = _finished, workflowId = "level-up" }),
            ("get_character_workflow_step", new { characterId = _finished }),
            ("discard_character_workflow", new { characterId = _finished }),
            ("return_to_previous_level", new { characterId = _finished }),
            ("add_character_item", new { characterId = _finished, name = "Stolen" }),
            ("change_character_item", new { characterId = _finished, itemId = "x", quantity = 2 }),
            ("remove_character_item", new { characterId = _finished, itemId = "x" }),
            ("change_character_play", new { characterId = _finished, notes = "Taken" }),
        ];
        (string Tool, object Arguments)[] hidden =
        [
            ("get_character", new { characterId = _unfinished }),
            ("get_character_play", new { characterId = _unfinished }),
            ("get_character_workflow_step", new { characterId = _unfinished }),
            ("change_character_workflow_step", new { characterId = _unfinished, stepId = "app.name", name = "Taken" }),
            ("complete_character_workflow", new { characterId = _unfinished }),
        ];

        foreach (var (tool, arguments) in calls)
        {
            var refused = await client.RefusedAsync(tool, arguments);
            Assert.True(refused.Contains(isMember ? "Not allowed:" : "Not found:", StringComparison.Ordinal), $"{tool}: {refused}");
        }

        foreach (var (tool, arguments) in hidden)
        {
            var refused = await client.RefusedAsync(tool, arguments);
            Assert.True(refused.Contains("Not found:", StringComparison.Ordinal), $"{tool}: {refused}");
        }

        if (isMember)
        {
            Assert.NotEmpty((await client.ToolAsync("get_character_play", new { characterId = _finished })).GetProperty("resources").EnumerateArray());
        }
        else
        {
            Assert.Contains("Not found:", await client.RefusedAsync("get_character_play", new { characterId = _finished }), StringComparison.Ordinal);
            Assert.Contains(
                "Not found:",
                await client.RefusedAsync("create_campaign_character", new { campaignId = _campaignId }),
                StringComparison.Ordinal);
        }

        Assert.Contains(
            isMember ? "Not allowed:" : "Not found:",
            await client.RefusedAsync("create_campaign_character", new { campaignId = _campaignId, forCampaign = true }),
            StringComparison.Ordinal);
    }

    [Fact]
    public async Task TheGameMasterWorksOnTheCharacterOfAPlayerAndCreatesOneForTheCampaign()
    {
        await _gameMaster.ToolAsync("change_character_play", new { characterId = _finished, notes = "Seen by the game master" });
        await _gameMaster.ToolAsync("add_character_item", new { characterId = _finished, name = "Sealed letter" });
        await _gameMaster.ToolAsync("start_character_workflow", new { characterId = _finished, workflowId = "level-up" });
        await _gameMaster.ToolAsync("discard_character_workflow", new { characterId = _finished });
        var sheet = await _player.ToolAsync("get_character_play", new { characterId = _finished });
        Assert.Equal("Seen by the game master", sheet.GetProperty("notes").GetString());

        var created = await _gameMaster.ToolAsync(
            "create_campaign_character", new { campaignId = _campaignId, forCampaign = true });
        var id = created.GetProperty("characterId").GetGuid();
        await _gameMaster.ChangeStepAsync(id, "app.name", new { name = "Ferryman" });

        Assert.Equal("Ferryman", (await _gameMaster.StepAsync(id)).GetProperty("name").GetString());
        Assert.Contains(
            "Not found:", await _player.RefusedAsync("get_character_workflow_step", new { characterId = id }), StringComparison.Ordinal);
    }
}
