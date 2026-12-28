using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class NpcCompanionApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string Fields = "id npcArticleId isCompanion companionArticleId npcReturnRequestedAt play owner { displayName }";

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("lantern-guild");

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task AnNpcJoinsTheGroupAndReturnsWhenItsPlayerAgrees()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await gameMaster.CreateCampaignAsync("lantern-guild");
        var playerId = await JoinAsync(gameMaster, player, campaignId);
        var articleId = (await MutateAsync(gameMaster, "createArticle", "article { id }", new { campaignId, name = "Vex", category = "PERSON" }))
            .GetProperty("article").GetProperty("id").GetString()!;
        await MutateAsync(gameMaster, "updateArticle", "article { id }", new
        {
            id = articleId,
            name = "Vex",
            category = "PERSON",
            status = "CANON",
            references = Array.Empty<object>(),
            npc = new { appearance = "A scar", secret = "Crown spy" },
        });
        var id = await CreateSheetAsync(gameMaster, articleId);
        await MutateAsync(gameMaster, "changeCharacterPlay", "character { id }", new { id, patch = """{"used":{"hitPoints":2}}""" });

        var joined = await ConvertAsync(gameMaster, "addNpcToGroup", new { articleId, ownerId = playerId });

        Assert.Equal((id, "Gus"), (joined.GetProperty("id").GetString(), joined.GetProperty("owner").GetProperty("displayName").GetString()));
        Assert.Equal((0, 1), await CountAsync(gameMaster, campaignId));
        await MutateAsync(gameMaster, "setArticleRelease", "article { id }", new { id = articleId, isReleased = true });
        var seen = await player.GraphQLAsync(
            $$"""query($id: ID!) { node(id: $id) { ... on Article { npc { appearance secret } companion { {{Fields}} } } } }""",
            new { id = articleId });
        var article = seen.GetProperty("data").GetProperty("node");
        Assert.Equal(id, article.GetProperty("companion").GetProperty("id").GetString());
        Assert.Equal(articleId, article.GetProperty("companion").GetProperty("companionArticleId").GetString());
        Assert.DoesNotContain("Crown spy", seen.ToString(), StringComparison.Ordinal);

        var asked = await ConvertAsync(gameMaster, "returnCharacterToNpc", new { id });
        Assert.NotEqual(JsonValueKind.Null, asked.GetProperty("npcReturnRequestedAt").ValueKind);
        Assert.Equal((0, 1), await CountAsync(gameMaster, campaignId));

        var answered = await ConvertAsync(player, "answerNpcReturn", new { id, agrees = true });

        Assert.Equal(JsonValueKind.Null, answered.ValueKind);
        Assert.Equal((1, 0), await CountAsync(gameMaster, campaignId));
        var back = (await gameMaster.GraphQLAsync($$"""query($id: ID!) { character(id: $id) { {{Fields}} } }""", new { id }))
            .GetProperty("data").GetProperty("character");
        Assert.Equal(articleId, back.GetProperty("npcArticleId").GetString());
        Assert.Contains("\"hitPoints\"", back.GetProperty("play").GetString(), StringComparison.Ordinal);
    }

    private static async Task<string> CreateSheetAsync(HttpClient client, string articleId)
    {
        var started = (await MutateAsync(client, "startNpcCharacter", "character { id draft { state } }", new { articleId }))
            .GetProperty("character");
        var id = started.GetProperty("id").GetString()!;
        var state = JsonNode.Parse(started.GetProperty("draft").GetProperty("state").GetString()!)!;
        state["entries"]!.AsArray().Add(new JsonObject { ["id"] = "lantern-guild:path:warden" });
        await MutateAsync(client, "saveCharacterDraft", "character { id }", new { id, stepId = "review", state = state.ToJsonString(), name = "Vex" });
        await MutateAsync(client, "completeCharacterWorkflow", "character { id }", new { id });

        return id;
    }

    private static async Task<JsonElement> ConvertAsync(HttpClient client, string mutation, object input) =>
        (await MutateAsync(client, mutation, $"character {{ {Fields} }}", input)).GetProperty("character");

    private static async Task<(int Npcs, int Characters)> CountAsync(HttpClient client, string id)
    {
        var campaign = (await client.GraphQLAsync(
                "query($id: ID!) { campaign(id: $id) { npcs { name } characters { id } } }", new { id }))
            .GetProperty("data").GetProperty("campaign");

        return (campaign.GetProperty("npcs").GetArrayLength(), campaign.GetProperty("characters").GetArrayLength());
    }

    private static async Task<string> JoinAsync(HttpClient gameMaster, HttpClient player, string campaignId)
    {
        var invited = await MutateAsync(
            gameMaster,
            "inviteToCampaign",
            "campaign { membership { invitations { token } } }",
            new { id = campaignId, invitee = new { name = "Gus" }, role = "PLAYER" });
        var token = invited.GetProperty("campaign").GetProperty("membership").GetProperty("invitations")[0].GetProperty("token").GetString();
        await MutateAsync(player, "acceptInvitation", "invitation { campaignId }", new { token });
        var members = await gameMaster.GraphQLAsync(
            "query($id: ID!) { campaign(id: $id) { membership { members { userId isViewer } } } }", new { id = campaignId });

        return members.GetProperty("data").GetProperty("campaign").GetProperty("membership").GetProperty("members").EnumerateArray()
            .Single(member => !member.GetProperty("isViewer").GetBoolean()).GetProperty("userId").GetString()!;
    }

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, string fields, object input)
    {
        var type = $"{char.ToUpperInvariant(mutation[0])}{mutation[1..]}Input";
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{type}}!) {
              {{mutation}}(input: $input) { {{fields}} errors { ... on Error { message } } }
            }
            """,
            new { input });
        var payload = result.GetProperty("data").GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());

        return payload;
    }
}
