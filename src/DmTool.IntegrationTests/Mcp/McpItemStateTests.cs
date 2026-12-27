using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpItemStateTests(SharedApi factory) : IAsyncLifetime
{
    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("cinder-watch");

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task GetCharacterShowsTheStatesOfItemsAndWhyOneIsLocked()
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await CreateWardenAsync(player);
        var inventory = """
            {"inventory":{
              "lantern":{"entry":"cinder-watch:supply:ash-lantern","quantity":1},
              "horn":{"entry":"cinder-watch:gear:watch-horn","quantity":1}
            }}
            """;
        Assert.Null(await ChangePlayAsync(player, id, inventory));
        Assert.Null(await ChangePlayAsync(player, id, """{"inventory":{"lantern":{"states":{"bonded":true}}}}"""));

        Assert.Equal(
            "Needs the drilled Fire hook.",
            await ChangePlayAsync(player, id, """{"inventory":{"horn":{"states":{"bonded":true}}}}"""));

        var character = await player.CallToolAsync("get_character", new { characterId = BookClient.ToGuid(id) });
        var items = JsonNode.Parse(character.GetProperty("calculation").GetProperty("stats").GetString()!)!["inventory"]!;
        Assert.True(items["lantern"]!["states"]!["bonded"]!.GetValue<bool>());
        Assert.False(items["horn"]!["states"]!["bonded"]!.GetValue<bool>());
        Assert.Equal("Needs the drilled Fire hook.", items["horn"]!["stateLocks"]!["bonded"]!["en"]!.GetValue<string>());
    }

    private static async Task<string> CreateWardenAsync(HttpClient client)
    {
        var started = await client.GraphQLAsync(
            """mutation { startOwnCharacter(input: { ruleSystemId: "cinder-watch" }) { character { id } } }""");
        var id = started.GetProperty("data").GetProperty("startOwnCharacter").GetProperty("character").GetProperty("id")
            .GetString()!;
        var draft = await client.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id });
        var state = JsonNode.Parse(
            draft.GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString()!)!;
        state["entries"] = new JsonArray(new JsonObject { ["id"] = "cinder-watch:calling:warden" });
        state["choices"]!["cinder-watch:calling:warden#drills"] =
            JsonNode.Parse("""{"entries":["cinder-watch:tool:sling","cinder-watch:tool:long-saw"]}""");
        state["choices"]!["create#watchword"] = JsonNode.Parse("""{"options":["steady"]}""");
        state["choices"]!["create#home"] = JsonNode.Parse("""{"options":["tower"]}""");
        var result = await client.GraphQLAsync(
            """
            mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) {
              saveCharacterDraft(input: $draft) { errors { ... on Error { message } } }
              completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } }
            }
            """,
            new { draft = new { id, stepId = "review", state = state.ToJsonString(), name = "Mira" }, complete = new { id } });
        Assert.DoesNotContain("message", result.ToString(), StringComparison.Ordinal);
        return id;
    }

    private static async Task<string?> ChangePlayAsync(HttpClient client, string id, string patch)
    {
        var result = await client.GraphQLAsync(
            "mutation($input: ChangeCharacterPlayInput!) { changeCharacterPlay(input: $input) { errors { ... on Error { message } } } }",
            new { input = new { id, patch } });
        var errors = result.GetProperty("data").GetProperty("changeCharacterPlay").GetProperty("errors");

        return errors.ValueKind == JsonValueKind.Null
            ? null
            : Assert.Single(errors.EnumerateArray()).GetProperty("message").GetString();
    }
}
