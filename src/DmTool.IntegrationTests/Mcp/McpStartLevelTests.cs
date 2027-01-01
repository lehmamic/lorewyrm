using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpStartLevelTests(SharedApi factory) : IAsyncLifetime
{
    private const string System = "moss-courier";
    private const string Unguided = "cinder-watch";
    private const string PeatRunners = "moss-courier:guild:peat-runners";
    private const string BellCarriers = "moss-courier:guild:bell-carriers";
    private const string CallSigns = "moss-courier:trick:call-signs";
    private const string FogMap = "moss-courier:trick:fog-map";
    private const string DryKnots = "moss-courier:trick:dry-knots";
    private const string LongStride = "moss-courier:trick:long-stride";
    private const string Heirloom = "create#heirloom";
    private const string Training = "level-up#training";
    private const string Sign = CallSigns + "#sign";

    private static readonly Dictionary<string, string[]> Wanted = new() { [Sign] = ["one-long"] };

    private readonly HttpClient _player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync(System);

    public ValueTask DisposeAsync()
    {
        _player.Dispose();
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task ACreationThroughTheLevelsMakesTheSameCharacterAsSingleLevelUps()
    {
        var single = await CreateAsync(startLevel: 1);
        await FillFirstLevelAsync(single);
        AssertFinished(await CompleteAsync(single), level: 1);
        await _player.ToolAsync("start_character_workflow", new { characterId = single, workflowId = "level-up" });
        await TrainAsync(single, CallSigns);
        AssertFinished(await CompleteAsync(single), level: 2);
        await _player.ToolAsync("start_character_workflow", new { characterId = single, workflowId = "level-up" });
        await TrainAsync(single, FogMap);
        AssertFinished(await CompleteAsync(single), level: 3);

        var guided = await CreateAsync(startLevel: 3);
        await FillFirstLevelAsync(guided);
        AssertContinues(await CompleteAsync(guided), level: 1);
        await TrainAsync(guided, CallSigns);
        AssertContinues(await CompleteAsync(guided), level: 2);
        await TrainAsync(guided, FogMap);
        AssertFinished(await CompleteAsync(guided), level: 3);

        var expected = await StateAsync(single);
        var actual = await StateAsync(guided);
        Assert.False(expected.ContainsKey("startLevel"));
        Assert.Equal(3, (int)actual["startLevel"]!);
        actual.Remove("startLevel");
        actual["choices"]!.AsObject().Remove(Heirloom);
        Assert.True(JsonNode.DeepEquals(expected, actual), $"{expected}\n{actual}");
    }

    [Fact]
    public async Task ThePluginSetsStartingGoodsByTheStartLevel()
    {
        var first = await CreateAsync(startLevel: 1);
        var third = await CreateAsync(startLevel: 3);

        Assert.Empty(await OfferedAsync(first, "gear"));
        Assert.Equal([Heirloom], await OfferedAsync(third, "gear"));

        await _player.ChangeStepAsync(third, "app.name", new { name = "Tarn" });
        await _player.FillStepAsync(third, "guild", new Dictionary<string, string[]> { ["guild"] = [PeatRunners] });
        Assert.Contains(
            "still open",
            await _player.RefusedAsync("complete_character_workflow", new { characterId = third }),
            StringComparison.Ordinal);
    }

    [Fact]
    public async Task GoingBackKeepsTheLevelsAboveAndCarriesTheChangeUp()
    {
        var id = await CreateAsync(startLevel: 4);
        await FillFirstLevelAsync(id);
        await CompleteAsync(id);
        await TrainAsync(id, CallSigns);
        await CompleteAsync(id);
        await TrainAsync(id, FogMap);
        await CompleteAsync(id);
        await TrainAsync(id, LongStride);

        for (var level = 3; level > 0; level--)
        {
            await _player.ToolAsync("return_to_previous_level", new { characterId = id });
            Assert.Equal(level, (await _player.StepAsync(id)).GetProperty("level").GetInt32());
        }

        await _player.RefusedAsync("return_to_previous_level", new { characterId = id });

        await _player.ChangeStepAsync(id, "guild", new { entries = new[] { new { id = BellCarriers } } });
        AssertContinues(await CompleteAsync(id), level: 1);
        await _player.ChangeStepAsync(
            id, "training", new { choices = new[] { new { key = Training, entries = new[] { DryKnots } } } });
        AssertContinues(await CompleteAsync(id), level: 2);
        AssertContinues(await CompleteAsync(id), level: 3);
        AssertFinished(await CompleteAsync(id), level: 4);

        var state = await StateAsync(id);
        var choices = state["choices"]!.AsObject();
        Assert.Equal([BellCarriers, DryKnots, FogMap], state["entries"]!.AsArray().Select(entry => (string)entry!["id"]!));
        Assert.False(choices.ContainsKey(Sign));
        Assert.Equal(LongStride, (string)choices[Training]!["entries"]![0]!);
    }

    [Fact]
    public async Task ATrickThatALowerLevelTakesIsOpenAgainAbove()
    {
        var id = await CreateAsync(startLevel: 3);
        await FillFirstLevelAsync(id);
        await CompleteAsync(id);
        await TrainAsync(id, FogMap);
        await CompleteAsync(id);
        await TrainAsync(id, DryKnots);
        await _player.ToolAsync("return_to_previous_level", new { characterId = id, level = 3 });
        await TrainAsync(id, DryKnots);
        AssertContinues(await CompleteAsync(id), level: 2);

        Assert.Contains(
            "still open",
            await _player.RefusedAsync("complete_character_workflow", new { characterId = id }),
            StringComparison.Ordinal);
        await TrainAsync(id, LongStride);
        AssertFinished(await CompleteAsync(id), level: 3);
    }

    [Fact]
    public async Task ARepeatedCallDoesNotReachAnotherLevel()
    {
        var id = await CreateAsync(startLevel: 3);
        await FillFirstLevelAsync(id);
        await _player.ToolAsync("complete_character_workflow", new { characterId = id, level = 1 });
        await TrainAsync(id, FogMap);

        Assert.Contains(
            "on level 2 by now",
            await _player.RefusedAsync("complete_character_workflow", new { characterId = id, level = 1 }),
            StringComparison.Ordinal);
        await _player.ToolAsync("return_to_previous_level", new { characterId = id, level = 2 });
        await _player.RefusedAsync("return_to_previous_level", new { characterId = id, level = 2 });
        Assert.Equal(1, (await _player.StepAsync(id)).GetProperty("level").GetInt32());
    }

    [Fact]
    public async Task ACharacterOfACampaignStartsAtItsLevelUpToWhatThePluginGuides()
    {
        var campaignId = BookClient.ToGuid(await _player.CreateCampaignAsync(System, startLevel: 7));
        var created = await _player.ToolAsync("create_campaign_character", new { campaignId });
        var view = await _player.StepAsync(created.GetProperty("characterId").GetGuid());

        Assert.Equal((1, 5), (view.GetProperty("level").GetInt32(), view.GetProperty("startLevel").GetInt32()));
    }

    [Theory]
    [InlineData(System, 0, 5)]
    [InlineData(System, 6, 5)]
    [InlineData(Unguided, 2, 1)]
    public async Task RefusesAStartLevelThatThePluginDoesNotGuideTo(string ruleSystemId, int startLevel, int highest)
    {
        await factory.InstallFixturePluginAsync(ruleSystemId);

        Assert.Contains(
            $"up to level {highest}.",
            await _player.RefusedAsync("create_character", new { ruleSystemId, startLevel }),
            StringComparison.Ordinal);
    }

    private async Task<Guid> CreateAsync(int startLevel) =>
        (await _player.ToolAsync("create_character", new { ruleSystemId = System, startLevel }))
        .GetProperty("characterId").GetGuid();

    private async Task FillFirstLevelAsync(Guid id)
    {
        await _player.ChangeStepAsync(id, "app.name", new { name = "Tarn" });
        await _player.FillWorkflowAsync(id, new Dictionary<string, string[]> { ["guild"] = [PeatRunners] });
    }

    private async Task TrainAsync(Guid id, string trick)
    {
        await _player.ChangeStepAsync(id, "training", new { choices = new[] { new { key = Training, entries = new[] { trick } } } });
        await _player.FillStepAsync(id, "growth", Wanted);
    }

    private Task<JsonElement> CompleteAsync(Guid id) =>
        _player.ToolAsync("complete_character_workflow", new { characterId = id });

    private async Task<string[]> OfferedAsync(Guid id, string stepId) =>
    [
        .. (await _player.StepAsync(id, stepId)).GetProperty("step").GetProperty("choices").EnumerateArray()
            .Select(choice => choice.GetProperty("key").GetString()!),
    ];

    private async Task<JsonObject> StateAsync(Guid id) =>
        JsonNode.Parse((await _player.CallToolAsync("get_character", new { characterId = id }))
            .GetProperty("state").GetString()!)!.AsObject();

    private static void AssertContinues(JsonElement completed, int level)
    {
        Assert.Equal(level, completed.GetProperty("level").GetInt32());
        Assert.Equal("level-up", completed.GetProperty("nextLevel").GetProperty("workflowId").GetString());
    }

    private static void AssertFinished(JsonElement completed, int level)
    {
        Assert.Equal(level, completed.GetProperty("level").GetInt32());
        Assert.False(completed.TryGetProperty("nextLevel", out var next) && next.ValueKind != JsonValueKind.Null);
    }
}
