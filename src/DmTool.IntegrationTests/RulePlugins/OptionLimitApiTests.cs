using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class OptionLimitApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string Colour = "lantern-guild:path:warden#lantern-colour";

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("lantern-guild");

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Theory]
    [InlineData("en", "Violet glass is reserved for the guild master.")]
    [InlineData("de", "Violettes Glas ist der Gildenmeisterin vorbehalten.")]
    public async Task RefusesToCreateACharacterWithALockedOption(string locale, string reason)
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await StartAsync(player);
        var state = await DraftAsync(player, id);
        state["entries"]!.AsArray().Add(new JsonObject { ["id"] = "lantern-guild:path:warden" });
        state["choices"]![Colour] = new JsonObject { ["options"] = new JsonArray("violet") };

        Assert.Equal(reason, await FinishAsync(player, id, state, locale));

        state["choices"]![Colour] = new JsonObject { ["options"] = new JsonArray("amber") };

        Assert.Null(await FinishAsync(player, id, state, locale));
    }

    [Theory]
    [InlineData("en", "Drill the lamp to 2 before you keep the flame.")]
    [InlineData("de", "Übe die Lampe auf 2, bevor du die Flamme hütest.")]
    public async Task RefusesALevelUpWithALockedOption(string locale, string reason)
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await StartAsync(player);
        var created = await DraftAsync(player, id);
        created["entries"]!.AsArray().Add(new JsonObject { ["id"] = "lantern-guild:path:warden" });
        Assert.Null(await FinishAsync(player, id, created, locale));
        var started = await player.GraphQLAsync(
            """
            mutation($id: ID!) {
              startCharacterWorkflow(input: { id: $id, workflowId: "level-up" }) { errors { ... on Error { message } } }
            }
            """,
            new { id });
        Assert.DoesNotContain("message", started.ToString(), StringComparison.Ordinal);
        var state = await DraftAsync(player, id);
        var entries = state["entries"]!.AsArray();
        entries.Add(new JsonObject { ["id"] = "lantern-guild:calling:flamekeeper" });

        Assert.Equal(reason, await FinishAsync(player, id, state, locale));

        entries.RemoveAt(entries.Count - 1);
        entries.Add(new JsonObject { ["id"] = "lantern-guild:calling:lampwright" });

        Assert.Null(await FinishAsync(player, id, state, locale));
    }

    private static async Task<string> StartAsync(HttpClient client)
    {
        var started = await client.GraphQLAsync(
            """mutation { startOwnCharacter(input: { ruleSystemId: "lantern-guild" }) { character { id } } }""");

        return started.GetProperty("data").GetProperty("startOwnCharacter").GetProperty("character").GetProperty("id")
            .GetString()!;
    }

    private static async Task<JsonNode> DraftAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id });

        return JsonNode.Parse(
            result.GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString()!)!;
    }

    private static async Task<string?> FinishAsync(HttpClient client, string id, JsonNode state, string locale)
    {
        var result = await client.GraphQLAsync(
            """
            mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) {
              saveCharacterDraft(input: $draft) { errors { ... on Error { message } } }
              completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } }
            }
            """,
            new
            {
                draft = new { id, stepId = "review", state = state.ToJsonString(), name = "Mira" },
                complete = new { id, locale },
            });
        var data = result.GetProperty("data");
        Assert.Equal(JsonValueKind.Null, data.GetProperty("saveCharacterDraft").GetProperty("errors").ValueKind);
        var errors = data.GetProperty("completeCharacterWorkflow").GetProperty("errors");

        return errors.ValueKind == JsonValueKind.Null
            ? null
            : Assert.Single(errors.EnumerateArray()).GetProperty("message").GetString();
    }
}
