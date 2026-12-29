using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class EncounterApiTests(SharedApi factory)
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";

    private const string Fields =
        """
        id title isPlayed playedAt usesActiveParty party { name level takesPart } scene { articleId name } scenes { articleId } session { sessionId title }
        combatants { id name entryId statblockId npcId side quantity loot { entryId text count } }
        rating(locale: "de") { issue opponents difficulty { rating value thresholds { rating value } } }
        """;

    [Fact]
    public async Task FillsLinksDeletesAndRestores()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await factory.CreateCampaignWithBooksAsync(client, BookClient.SampleBook);
        var sceneId = await CreateArticleAsync(client, campaignId, "SCENE");
        var sessionId = (await client.GraphQLAsync(
                "mutation($input: CreateSessionInput!) { createSession(input: $input) { session { id } } }",
                new { input = new { campaignId, title = "Session 1" } }))
            .GetProperty("data").GetProperty("createSession").GetProperty("session").GetProperty("id").GetString();

        var created = await MutateAsync(client, "createEncounter", new { campaignId, title = "Ambush", sceneId });
        Assert.True(created.GetProperty("usesActiveParty").GetBoolean());
        Assert.Equal("NO_PARTICIPANTS", created.GetProperty("rating").GetProperty("issue").GetString());
        var id = created.GetProperty("id").GetString();

        var filled = await MutateAsync(client, "changeEncounterCombatants", new
        {
            id,
            combatants = new[]
            {
                new
                {
                    name = "Höhlenkröte", entryId = CaveToad, side = "ENEMY", quantity = 3,
                    loot = new object[] { new { entryId = CaveToad, count = 3 }, new { text = "2W6 Gold" } },
                },
            },
        });
        var row = Assert.Single(filled.GetProperty("combatants").EnumerateArray());
        Assert.Equal((CaveToad, 3, 2), (
            row.GetProperty("entryId").GetString(), row.GetProperty("quantity").GetInt32(), row.GetProperty("loot").GetArrayLength()));
        Assert.Equal([3, 1], row.GetProperty("loot").EnumerateArray().Select(item => item.GetProperty("count").GetInt32()));

        var linked = await MutateAsync(client, "linkEncounterToSession", new { id, sessionId });
        Assert.Equal((sceneId, sessionId), (
            linked.GetProperty("scene").GetProperty("articleId").GetString(),
            linked.GetProperty("session").GetProperty("sessionId").GetString()));

        Assert.False(linked.GetProperty("isPlayed").GetBoolean());
        var played = await MutateAsync(client, "setEncounterPlayed", new { id, isPlayed = true });
        Assert.True(played.GetProperty("isPlayed").GetBoolean());
        Assert.Equal(JsonValueKind.String, played.GetProperty("playedAt").ValueKind);

        await client.GraphQLAsync("mutation($id: ID!) { deleteEncounter(input: { id: $id }) { id } }", new { id });
        Assert.Empty(await ListAsync(client, campaignId));

        await MutateAsync(client, "restoreEncounter", new { id });
        Assert.Equal("Ambush", Assert.Single(await ListAsync(client, campaignId)).GetProperty("title").GetString());
    }

    [Fact]
    public async Task TheOlderMutationKeepsTheOtherScenes()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await client.CreateCampaignAsync();
        var bridge = (await CreateArticleAsync(client, campaignId, "SCENE"))!;
        var cellar = (await CreateArticleAsync(client, campaignId, "SCENE"))!;
        var attic = (await CreateArticleAsync(client, campaignId, "SCENE"))!;
        var id = (await MutateAsync(client, "createEncounter", new { campaignId, title = "Ambush", sceneId = bridge }))
            .GetProperty("id").GetString();

        var assigned = await MutateAsync(client, "setEncounterScene", new { id, sceneId = cellar, isAssigned = true });
        Assert.Equal([bridge, cellar], Scenes(assigned));
        Assert.Equal(bridge, assigned.GetProperty("scene").GetProperty("articleId").GetString());

        Assert.Equal([attic, cellar], Scenes(await MutateAsync(client, "linkEncounterToScene", new { id, sceneId = attic })));
        Assert.Equal([cellar], Scenes(await MutateAsync(client, "linkEncounterToScene", new { id, sceneId = (string?)null })));
        Assert.Empty(Scenes(await MutateAsync(client, "setEncounterScene", new { id, sceneId = cellar, isAssigned = false })));
    }

    [Fact]
    public async Task ReportsAnUnknownOpponent()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await client.CreateCampaignAsync();
        var id = (await MutateAsync(client, "createEncounter", new { campaignId, title = "Ambush" })).GetProperty("id").GetString();

        var result = await SendAsync(client, "changeEncounterCombatants", new
        {
            id,
            combatants = new[] { new { name = "Toad", entryId = "dnd-2024:monster:unknown", side = "ENEMY", quantity = 1 } },
        });

        Assert.Contains("unknown", result.GetProperty("errors")[0].GetProperty("message").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task StrangersFindNoEncounter()
    {
        using var owner = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");
        var created = await MutateAsync(
            owner, "createEncounter", new { campaignId = await owner.CreateCampaignAsync(), title = "Ambush" });

        var read = await stranger.GraphQLAsync(
            "query($id: ID!) { encounter(id: $id) { id } node(id: $id) { id } }", new { id = created.GetProperty("id").GetString() });

        Assert.Equal(JsonValueKind.Null, read.GetProperty("data").GetProperty("encounter").ValueKind);
        Assert.Equal(JsonValueKind.Null, read.GetProperty("data").GetProperty("node").ValueKind);
    }

    private static string[] Scenes(JsonElement encounter) =>
        [.. encounter.GetProperty("scenes").EnumerateArray().Select(scene => scene.GetProperty("articleId").GetString()!)];

    private static async Task<string?> CreateArticleAsync(HttpClient client, string campaignId, string category)
    {
        var result = await client.GraphQLAsync(
            "mutation($input: CreateArticleInput!) { createArticle(input: $input) { article { id } } }",
            new { input = new { campaignId, name = "The bridge", category } });
        return result.GetProperty("data").GetProperty("createArticle").GetProperty("article").GetProperty("id").GetString();
    }

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, object input) =>
        (await SendAsync(client, mutation, input)).GetProperty("encounter");

    private static async Task<JsonElement> SendAsync(HttpClient client, string mutation, object input)
    {
        var type = char.ToUpperInvariant(mutation[0]) + mutation[1..];
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{type}}Input!) {
              {{mutation}}(input: $input) { encounter { {{Fields}} } errors { ... on Error { message } } }
            }
            """,
            new { input });
        return result.GetProperty("data").GetProperty(mutation);
    }

    private static async Task<JsonElement[]> ListAsync(HttpClient client, string campaignId)
    {
        var result = await client.GraphQLAsync(
            $$"""query($id: ID!) { campaign(id: $id) { encounters { {{Fields}} } } }""", new { id = campaignId });
        return [.. result.GetProperty("data").GetProperty("campaign").GetProperty("encounters").EnumerateArray()];
    }
}
