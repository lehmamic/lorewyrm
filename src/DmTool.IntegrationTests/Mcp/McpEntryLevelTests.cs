using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpEntryLevelTests(SharedApi factory) : IAsyncLifetime
{
    private const string Smith = "twin-trades:trade:smith";
    private const string Scout = "twin-trades:trade:scout";
    private const string Bladewright = "twin-trades:path:bladewright";
    private const string MarchingSongs = "twin-trades:knack:marching-songs";

    private readonly HttpClient _player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("twin-trades");

    public ValueTask DisposeAsync()
    {
        _player.Dispose();
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task RaisesTwoTradesEachByItsOwnLevel()
    {
        var id = await CreateSmithAsync();
        Assert.Equal((1, 0), Dice(await CompleteAsync(id)));

        await StartLevelUpAsync(id, Scout);
        Assert.Equal([$"{Scout}#lesson", $"{Scout}#craft"], await OfferedAsync(id));
        await RefusesAsync(id, new { key = $"{Scout}#kit", options = new[] { "rope-coil" } });
        await RefusesAsync(id, new { key = $"{Smith}#path", entries = new[] { Bladewright } });
        await _player.FillStepAsync(id, "growth", new Dictionary<string, string[]>());
        Assert.Equal((1, 1), Dice(await CompleteAsync(id)));

        // Level 3 of the character is level 2 of the trade, so its path stays closed
        await StartLevelUpAsync(id, Smith);
        await RefusesAsync(id, new { key = $"{Smith}#path", entries = new[] { Bladewright } });
        Assert.Equal((2, 1), Dice(await CompleteAsync(id)));

        await StartLevelUpAsync(id, Smith);
        Assert.Equal([$"{Smith}#path"], await OfferedAsync(id));
        await RefusesAsync(id, new { key = $"{Smith}#path", entries = new[] { "twin-trades:path:marsh-eye" } });
        var path = new Dictionary<string, string[]> { [$"{Smith}#path"] = [Bladewright] };
        await _player.FillStepAsync(id, "growth", path);

        var changed = await PickAsync(id, Scout);
        var fallen = Assert.Single(changed.GetProperty("fallen").EnumerateArray());
        Assert.Equal($"{Smith}#path", fallen.GetProperty("key").GetString());
        await PickAsync(id, Smith);
        await _player.FillStepAsync(id, "growth", path);
        Assert.Equal((3, 1), Dice(await CompleteAsync(id)));

        var character = await _player.CallToolAsync("get_character", new { characterId = id });
        var state = JsonNode.Parse(character.GetProperty("state").GetString()!)!;
        Assert.Equal(
            [Smith, Scout],
            state["entries"]!.AsArray().Select(entry => (string)entry!["id"]!)
                .Where(entry => entry.StartsWith("twin-trades:trade:", StringComparison.Ordinal)));
        Assert.Equal(4, (int)state["level"]!);
    }

    [Fact]
    public async Task OffersTheChoicesOfAKnackByTheLevelOfTheCharacter()
    {
        var id = await CreateSmithAsync();
        await CompleteAsync(id);
        foreach (var expected in new[] { 1, 2 })
        {
            await StartLevelUpAsync(id, Scout);
            await _player.FillStepAsync(id, "growth", new Dictionary<string, string[]>());
            Assert.Equal((1, expected), Dice(await CompleteAsync(id)));
        }

        await StartLevelUpAsync(id, Scout);
        await _player.FillStepAsync(
            id, "growth", new Dictionary<string, string[]> { [$"{Scout}#knack"] = [MarchingSongs] });
        Assert.Contains($"{MarchingSongs}#song", await OfferedAsync(id));
        Assert.DoesNotContain($"{MarchingSongs}#song-5", await OfferedAsync(id));
        await CompleteAsync(id);

        // The scout that gave the knack stays at level 3 from here on
        await StartLevelUpAsync(id, Smith);
        Assert.Equal([$"{MarchingSongs}#song-5"], await OfferedAsync(id));
        await _player.FillStepAsync(id, "growth", new Dictionary<string, string[]>());
        await CompleteAsync(id);

        await StartLevelUpAsync(id, Smith);
        Assert.Equal([$"{Smith}#path"], await OfferedAsync(id));
        await _player.FillStepAsync(id, "growth", new Dictionary<string, string[]>());
        await CompleteAsync(id);

        await StartLevelUpAsync(id, Smith);
        Assert.Equal([$"{MarchingSongs}#song-7"], await OfferedAsync(id));
        await _player.FillStepAsync(id, "growth", new Dictionary<string, string[]>());
        Assert.Equal((4, 3), Dice(await CompleteAsync(id)));
    }

    private async Task<Guid> CreateSmithAsync()
    {
        var id = await _player.CreateCharacterAsync("twin-trades");
        await _player.ChangeStepAsync(id, "app.name", new { name = "Tarn" });
        await _player.FillWorkflowAsync(id, new Dictionary<string, string[]>
        {
            ["folk"] = ["twin-trades:folk:hillfolk"],
            ["upbringing"] = ["twin-trades:upbringing:mill"],
            ["trade"] = [Smith],
        });
        return id;
    }

    private async Task StartLevelUpAsync(Guid id, string trade)
    {
        await _player.ToolAsync("start_character_workflow", new { characterId = id, workflowId = "level-up" });
        await PickAsync(id, trade);
    }

    private Task<JsonElement> PickAsync(Guid id, string trade) =>
        _player.ChangeStepAsync(id, "trade", new { choices = new[] { new { key = "level-up#trade", entries = new[] { trade } } } });

    private async Task<string[]> OfferedAsync(Guid id) =>
    [
        .. (await _player.StepAsync(id, "growth")).GetProperty("step").GetProperty("choices").EnumerateArray()
            .Select(choice => choice.GetProperty("key").GetString()!),
    ];

    private async Task RefusesAsync(Guid id, object choice) =>
        Assert.Contains(
            "not offer",
            await _player.RefusedAsync(
                "change_character_workflow_step", new { characterId = id, stepId = "growth", choices = new[] { choice } }),
            StringComparison.Ordinal);

    private Task<JsonElement> CompleteAsync(Guid id) =>
        _player.ToolAsync("complete_character_workflow", new { characterId = id });

    private static (int D8, int D10) Dice(JsonElement completed)
    {
        int Max(string key) => completed.GetProperty("resources").EnumerateArray()
            .Where(resource => resource.GetProperty("key").GetString() == key)
            .Sum(resource => resource.GetProperty("max").GetInt32());

        return (Max("tradeDice.d8"), Max("tradeDice.d10"));
    }
}
