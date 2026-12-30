using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Mcp;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class SharedListApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string Rigger = "knot-loft:calling:rigger";
    private const string SmallKnot = $"{Rigger}#small-knot";
    private const string GreatKnot = $"{Rigger}#great-knot";

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("knot-loft");

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task ChangesOneOfTwoChoicesOfAListWithDifferentOffers()
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var characterId = await player.CreateCharacterAsync("knot-loft");
        await player.ChangeStepAsync(characterId, "app.name", new { name = "Tove" });
        await player.FillWorkflowAsync(characterId, new Dictionary<string, string[]>
        {
            ["calling"] = [Rigger],
            [SmallKnot] = ["knot-loft:knot:thumb-loop"],
            [GreatKnot] = ["knot-loft:knot:barge-cradle"],
        });
        await player.ToolAsync("complete_character_workflow", new { characterId });
        var mine = await player.GraphQLAsync("{ myCharacters { id } }");
        var id = Assert.Single(mine.GetProperty("data").GetProperty("myCharacters").EnumerateArray()).GetProperty("id").GetString();

        var selection = JsonSerializer.Serialize(new { entries = new[] { "knot-loft:knot:storm-crown" } });
        var changed = await player.GraphQLAsync(
            "mutation($input: ChangeCharacterChoicesInput!) { changeCharacterChoices(input: $input) "
            + "{ character { state } errors { ... on Error { message } } } }",
            new { input = new { id, changes = new[] { new { key = GreatKnot, selection } } } });

        var payload = changed.GetProperty("data").GetProperty("changeCharacterChoices");
        Assert.Equal(JsonValueKind.Null, payload.GetProperty("errors").ValueKind);
        var choices = JsonNode.Parse(payload.GetProperty("character").GetProperty("state").GetString()!)!["choices"]!;
        Assert.Equal("knot-loft:knot:thumb-loop", (string)choices[SmallKnot]!["entries"]![0]!);
        Assert.Equal("knot-loft:knot:storm-crown", (string)choices[GreatKnot]!["entries"]![0]!);
    }
}
