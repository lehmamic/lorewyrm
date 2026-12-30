using System.Text.Json;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class CharacterApiTests(SharedApi factory)
{
    private const string Fields =
        "id name status state ruleSystemId viewerCanEdit draft { workflowId stepId state } ";

    private const string Choices =
        """
        {"dnd-2024:class:fighter#skills":{"entries":["dnd-2024:skill:history","dnd-2024:skill:perception"]},
         "dnd-2024:class:fighter#weapon-mastery-1":{"entries":["dnd-2024:weapon:flail","dnd-2024:weapon:greatsword","dnd-2024:weapon:javelin"]},"dnd-2024:class:fighter#equipment":{"options":["b"]},"dnd-2024:feature:fighter-fighting-style#fighting-style":{"entries":["dnd-2024:feat:defense"]},
         "dnd-2024:background:soldier#tool":{"entries":["dnd-2024:tool:dice"]},"dnd-2024:background:soldier#equipment":{"options":["b"]},
         "create#alignment":{"options":["neutral"]},"create#ability-method":{"options":["standard-array"]},"create#standard-array":{"assign":{"str":15,"dex":14,"con":13,"int":8,"wis":10,"cha":12}},"create#languages":{"entries":["dnd-2024:language:elvish","dnd-2024:language:giant"]},
         "dnd-2024:background:soldier#ability-scores":{"assign":{"str":2,"con":1}}}
        """;

    private static readonly string Complete = State("""[{"id":"dnd-2024:class:fighter"},{"id":"dnd-2024:background:soldier"},{"id":"dnd-2024:species:orc"}]""", Choices);

    [Fact]
    public async Task ResumesAnInterruptedCreationAndCompletesIt()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var (campaignId, id) = await StartAsync(client);
        var halfway = State("""[{"id":"dnd-2024:class:fighter"}]""", "{}");

        await SaveAsync(client, id, "background", halfway, null);
        var resumed = await ReadAsync(client, id);

        Assert.Equal("DRAFT", resumed.GetProperty("status").GetString());
        Assert.Equal("background", resumed.GetProperty("draft").GetProperty("stepId").GetString());
        Assert.Equal(halfway, resumed.GetProperty("draft").GetProperty("state").GetString());

        var refused = await CompleteAsync(client, id, "de");
        Assert.Contains(
            "Wähle einen Hintergrund.",
            refused.GetProperty("errors")[0].GetProperty("message").GetString(),
            StringComparison.Ordinal);

        await SaveAsync(client, id, "review", Complete, "Mira");
        var completed = (await CompleteAsync(client, id, "en")).GetProperty("character");

        Assert.Equal("ACTIVE", completed.GetProperty("status").GetString());
        Assert.Equal(Complete, completed.GetProperty("state").GetString());
        Assert.Equal(JsonValueKind.Null, completed.GetProperty("draft").ValueKind);
        Assert.Equal("Mira", Assert.Single(await ListAsync(client, campaignId)).GetProperty("name").GetString());
    }

    [Fact]
    public async Task RefusesAnUnknownStepAndABrokenState()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var (_, id) = await StartAsync(client);

        var unknownStep = await SaveAsync(client, id, "nowhere", Complete, null, expectErrors: true);
        var broken = await SaveAsync(client, id, "class", "{", null, expectErrors: true);

        Assert.Contains("nowhere", unknownStep.GetProperty("errors")[0].GetProperty("message").GetString(), StringComparison.Ordinal);
        Assert.Contains("JSON", broken.GetProperty("errors")[0].GetProperty("message").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task StrangersFindNoCharacter()
    {
        using var owner = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");
        var (_, id) = await StartAsync(owner);

        Assert.Equal(JsonValueKind.Null, (await ReadAsync(stranger, id)).ValueKind);
        var node = await stranger.GraphQLAsync("query($id: ID!) { node(id: $id) { id } }", new { id });
        Assert.Equal(JsonValueKind.Null, node.GetProperty("data").GetProperty("node").ValueKind);
    }

    [Fact]
    public async Task DeletesAndRestoresACharacter()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var (campaignId, id) = await StartAsync(client);

        await client.GraphQLAsync("mutation($id: ID!) { deleteCharacter(input: { id: $id }) { id } }", new { id });
        Assert.Empty(await ListAsync(client, campaignId));

        await client.GraphQLAsync("mutation($id: ID!) { restoreCharacter(input: { id: $id }) { character { id } } }", new { id });
        Assert.Single(await ListAsync(client, campaignId));
    }

    [Fact]
    public async Task ACampaignOffersTheThemeOfItsPlugin()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await client.CreateCampaignAsync();

        var result = await client.GraphQLAsync("query($id: ID!) { campaign(id: $id) { rulePlugin { theme } } }", new { id });

        var theme = JsonDocument.Parse(
            result.GetProperty("data").GetProperty("campaign").GetProperty("rulePlugin").GetProperty("theme").GetString()!).RootElement;
        Assert.Equal("serif", theme.GetProperty("headingFont").GetString());
        Assert.True(theme.GetProperty("tokens").TryGetProperty("accent", out _));
    }

    private static string State(string entries, string choices) =>
        $$$"""
        {"systemId":"dnd-2024","level":1,"values":{"str":15,"dex":14,"con":13,"int":8,"wis":10,"cha":12},"choices":{{{choices}}},"entries":{{{entries}}}}
        """;

    private static async Task<(string CampaignId, string Id)> StartAsync(HttpClient client)
    {
        var campaignId = await client.CreateCampaignAsync();
        var result = await client.GraphQLAsync(
            """
            mutation($input: StartCharacterInput!) {
              startCharacter(input: $input) { character { id draft { stepId } } errors { ... on Error { message } } }
            }
            """,
            new { input = new { campaignId, workflowId = "create" } });

        var character = result.GetProperty("data").GetProperty("startCharacter").GetProperty("character");
        Assert.Equal("app.name", character.GetProperty("draft").GetProperty("stepId").GetString());
        return (campaignId, character.GetProperty("id").GetString()!);
    }

    private static async Task<JsonElement> SaveAsync(
        HttpClient client, string id, string stepId, string state, string? name, bool expectErrors = false)
    {
        var result = await client.GraphQLAsync(
            """
            mutation($input: SaveCharacterDraftInput!) {
              saveCharacterDraft(input: $input) { character { id } errors { ... on Error { message } } }
            }
            """,
            new { input = new { id, stepId, state, name } });

        var payload = result.GetProperty("data").GetProperty("saveCharacterDraft");
        Assert.Equal(expectErrors, payload.GetProperty("errors").ValueKind != JsonValueKind.Null);
        return payload;
    }

    private static async Task<JsonElement> CompleteAsync(HttpClient client, string id, string locale)
    {
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: CompleteCharacterWorkflowInput!) {
              completeCharacterWorkflow(input: $input) { character { {{Fields}} } errors { ... on Error { message } } }
            }
            """,
            new { input = new { id, locale } });

        return result.GetProperty("data").GetProperty("completeCharacterWorkflow");
    }

    private static async Task<JsonElement> ReadAsync(HttpClient client, string id) =>
        (await client.GraphQLAsync($$"""query($id: ID!) { character(id: $id) { {{Fields}} } }""", new { id }))
        .GetProperty("data").GetProperty("character");

    private static async Task<JsonElement[]> ListAsync(HttpClient client, string campaignId) =>
    [
        .. (await client.GraphQLAsync("query($id: ID!) { campaign(id: $id) { characters { id name } } }", new { id = campaignId }))
            .GetProperty("data").GetProperty("campaign").GetProperty("characters").EnumerateArray(),
    ];
}
