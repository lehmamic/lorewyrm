using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace DmTool.IntegrationTests.Api;

public sealed class ArticlesTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string ArticleFields = "id name category parentId status summary content viewerCanEdit references { field target { articleId name } }";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task WritesTheWorldWikiAndOrdersIt()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = await CreateWorldAsync(client);

        var coast = await CreateArticleAsync(client, new { worldId, name = "Coast", category = "GEOGRAPHY" });
        var town = await CreateArticleAsync(client, new { worldId, name = "Port Lantern", category = "SETTLEMENT" });
        var person = await CreateArticleAsync(client, new { worldId, name = "Mira", category = "PERSON" });

        var updated = await client.GraphQLAsync(
            $$"""
            mutation($input: UpdateArticleInput!) {
              updateArticle(input: $input) { article { {{ArticleFields}} } errors { ... on Error { message } } }
            }
            """,
            new
            {
                input = new
                {
                    id = person,
                    name = "Mira",
                    category = "PERSON",
                    status = "CANON",
                    summary = "Harbour master",
                    content = "# Mira",
                    parentId = town,
                    references = new[] { new { field = "residence", targetId = town } },
                },
            });
        var article = updated.GetProperty("data").GetProperty("updateArticle").GetProperty("article");
        Assert.Equal(town, article.GetProperty("parentId").GetString());
        Assert.Equal(town, article.GetProperty("references")[0].GetProperty("target").GetProperty("articleId").GetString());

        var reordered = await client.GraphQLAsync(
            """
            mutation($input: ReorderArticlesInput!) {
              reorderArticles(input: $input) { articles { name order } errors { ... on Error { message } } }
            }
            """,
            new { input = new { worldId, orderedIds = new[] { town, coast } } });
        Assert.Equal(
            ["Port Lantern", "Coast"],
            reordered.GetProperty("data").GetProperty("reorderArticles").GetProperty("articles").EnumerateArray()
                .Select(entry => entry.GetProperty("name").GetString()));

        var list = await client.GraphQLAsync(
            "query($id: ID!) { node(id: $id) { ... on World { articles { articleId parentId name order } } } }",
            new { id = worldId });
        Assert.Equal(3, list.GetProperty("data").GetProperty("node").GetProperty("articles").GetArrayLength());
    }

    [Fact]
    public async Task StrangersCannotReadCampaignArticles()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Eve");
        var campaignId = await CreateCampaignAsync(gameMaster);
        var id = await CreateArticleAsync(gameMaster, new { campaignId, name = "The heist", category = "PLOT" });

        var own = await gameMaster.GraphQLAsync($"query($id: ID!) {{ node(id: $id) {{ ... on Article {{ {ArticleFields} }} }} }}", new { id });
        var foreign = await stranger.GraphQLAsync("query($id: ID!) { node(id: $id) { id } }", new { id });

        Assert.Equal("The heist", own.GetProperty("data").GetProperty("node").GetProperty("name").GetString());
        Assert.Equal(JsonValueKind.Null, foreign.GetProperty("data").GetProperty("node").ValueKind);
    }

    [Fact]
    public async Task ConnectsScenesAndListsThemForTheCampaign()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await CreateCampaignAsync(client);
        var road = await CreateArticleAsync(client, new { campaignId, name = "Road", category = "SCENE" });
        var camp = await CreateArticleAsync(client, new { campaignId, name = "Camp", category = "SCENE" });

        var set = await client.GraphQLAsync(
            """
            mutation($input: SetSceneTransitionsInput!) {
              setSceneTransitions(input: $input) {
                article { transitions { condition target { articleId name } } }
                errors { ... on Error { message } }
              }
            }
            """,
            new { input = new { id = road, transitions = new[] { new { targetId = camp, condition = "at night" } } } });
        var rejected = await client.GraphQLAsync(
            """
            mutation($input: SetSceneTransitionsInput!) {
              setSceneTransitions(input: $input) { article { id } errors { ... on Error { message } } }
            }
            """,
            new { input = new { id = road, transitions = new[] { new { targetId = road } } } });
        var read = await client.GraphQLAsync(
            "query($id: ID!) { campaign(id: $id) { sceneTransitions { sourceId targetId condition } } }",
            new { id = campaignId });

        var transition = Assert.Single(
            set.GetProperty("data").GetProperty("setSceneTransitions").GetProperty("article")
                .GetProperty("transitions").EnumerateArray());
        Assert.Equal(camp, transition.GetProperty("target").GetProperty("articleId").GetString());
        Assert.Single(
            rejected.GetProperty("data").GetProperty("setSceneTransitions").GetProperty("errors").EnumerateArray());
        var link = Assert.Single(
            read.GetProperty("data").GetProperty("campaign").GetProperty("sceneTransitions").EnumerateArray());
        Assert.Equal(road, link.GetProperty("sourceId").GetString());
        Assert.Equal(camp, link.GetProperty("targetId").GetString());
        Assert.Equal("at night", link.GetProperty("condition").GetString());
    }

    [Fact]
    public async Task LoadsTheContentOfTheCommandBarInOneQuery()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await CreateCampaignAsync(client);
        await CreateArticleAsync(client, new { campaignId, name = "The heist", category = "PLOT" });
        var worldId = await CreateWorldAsync(client);
        await CreateArticleAsync(client, new { worldId, name = "Port Lantern", category = "SETTLEMENT" });

        var result = await client.GraphQLAsync(
            """
            query loadCommandContentQuery {
              myCampaigns {
                id name viewerRole appearance { color } world { worldId name viewerCanView }
                articles { articleId parentId name category order status summary isCampaignArticle }
              }
              myWorlds {
                id name appearance { color }
                articles { articleId parentId name category order status summary isCampaignArticle }
              }
            }
            """);

        var data = result.GetProperty("data");
        var campaign = data.GetProperty("myCampaigns").EnumerateArray().Single();
        Assert.Equal("The heist", campaign.GetProperty("articles")[0].GetProperty("name").GetString());
        var world = data.GetProperty("myWorlds").EnumerateArray().Single(entry => entry.GetProperty("id").GetString() == worldId);
        Assert.Equal("Port Lantern", world.GetProperty("articles")[0].GetProperty("name").GetString());
    }

    [Fact]
    public async Task DeletesAndRestoresAnArticle()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = await CreateWorldAsync(client);
        var id = await CreateArticleAsync(client, new { worldId, name = "Coast", category = "GEOGRAPHY" });

        await client.GraphQLAsync("mutation($id: ID!) { deleteArticle(input: { id: $id }) { id } }", new { id });
        var afterDelete = await client.GraphQLAsync("query($id: ID!) { node(id: $id) { id } }", new { id });
        Assert.Equal(JsonValueKind.Null, afterDelete.GetProperty("data").GetProperty("node").ValueKind);

        await client.GraphQLAsync("mutation($id: ID!) { restoreArticle(input: { id: $id }) { article { id } } }", new { id });
        var afterRestore = await client.GraphQLAsync("query($id: ID!) { node(id: $id) { id } }", new { id });
        Assert.Equal(id, afterRestore.GetProperty("data").GetProperty("node").GetProperty("id").GetString());
    }

    [Fact]
    public async Task ReturnsTheSourceKeyAndRejectsADuplicate()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = await CreateWorldAsync(client);
        var input = new { worldId, name = "Coast", category = "GEOGRAPHY", sourceKey = "world/coast" };
        var id = await CreateArticleAsync(client, input);

        var duplicate = await client.GraphQLAsync(
            "mutation($input: CreateArticleInput!) { createArticle(input: $input) { errors { ... on Error { message } } } }",
            new { input });
        var read = await client.GraphQLAsync(
            """
            query($world: ID!, $article: ID!) {
              world: node(id: $world) { ... on World { articles { sourceKey } } }
              article: node(id: $article) { ... on Article { sourceKey } }
            }
            """,
            new { world = worldId, article = id });

        Assert.Contains(
            "world/coast",
            duplicate.GetProperty("data").GetProperty("createArticle").GetProperty("errors")[0].GetProperty("message").GetString());
        var data = read.GetProperty("data");
        Assert.Equal("world/coast", data.GetProperty("article").GetProperty("sourceKey").GetString());
        Assert.Equal("world/coast", data.GetProperty("world").GetProperty("articles")[0].GetProperty("sourceKey").GetString());
    }

    [Fact]
    public async Task WritesArticlesThroughMcp()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));

        var world = await CallToolAsync(client, "create_world", new { kind = "Own", name = "Aerthos" });
        var worldId = world.GetProperty("id").GetString();
        var created = await CallToolAsync(
            client, "create_article", new { worldId, name = "Port Lantern", category = "Settlement" });
        var listed = await CallToolAsync(client, "list_articles", new { worldId });

        Assert.Equal("Draft", created.GetProperty("status").GetString());
        Assert.Equal(created.GetProperty("id").GetString(), listed[0].GetProperty("id").GetString());
    }

    private static async Task<JsonElement> CallToolAsync(HttpClient client, string tool, object arguments)
    {
        var response = await client.PostAsJsonAsync(
            "/mcp",
            new { jsonrpc = "2.0", id = 1, method = "tools/call", @params = new { name = tool, arguments } },
            Token);
        var body = await response.Content.ReadAsStringAsync(Token);

        Assert.True(response.IsSuccessStatusCode, body);
        var json = body.StartsWith('{') ? body : body.Split('\n').Single(line => line.StartsWith("data:", StringComparison.Ordinal))[5..];
        var result = JsonDocument.Parse(json).RootElement.GetProperty("result");
        Assert.False(result.TryGetProperty("isError", out var isError) && isError.GetBoolean(), body);

        var text = result.GetProperty("content")[0].GetProperty("text").GetString()!;
        return JsonDocument.Parse(text).RootElement.Clone();
    }

    private static async Task<string> CreateWorldAsync(HttpClient client)
    {
        var result = await client.GraphQLAsync(
            """
            mutation { createWorld(input: { world: { kind: OWN, name: "Aerthos", appearance: { color: TEAL } } }) {
              world { id } errors { ... on Error { message } } } }
            """);

        return result.GetProperty("data").GetProperty("createWorld").GetProperty("world").GetProperty("id").GetString()!;
    }

    private static async Task<string> CreateCampaignAsync(HttpClient client)
    {
        var result = await client.GraphQLAsync(
            """
            mutation($input: CreateCampaignInput!) { createCampaign(input: $input) { campaign { id } } }
            """,
            new
            {
                input = new
                {
                    newWorld = new { kind = "OWN", name = "Aerthos", appearance = new { color = "TEAL" } },
                    kind = "CAMPAIGN",
                    name = "The Sunken Crown",
                    ruleSystemId = "dnd-2024",
                    startLevel = 1,
                    party = new { name = "Lanterns", plannedPlayers = Array.Empty<string>() },
                    rhythm = new { kind = "BY_ARRANGEMENT", slots = Array.Empty<object>() },
                    appearance = new { color = "AMBER" },
                },
            });

        return result.GetProperty("data").GetProperty("createCampaign").GetProperty("campaign").GetProperty("id").GetString()!;
    }

    private static async Task<string> CreateArticleAsync(HttpClient client, object input)
    {
        var result = await client.GraphQLAsync(
            """
            mutation($input: CreateArticleInput!) {
              createArticle(input: $input) { article { id } errors { ... on Error { message } } }
            }
            """,
            new { input });
        var payload = result.GetProperty("data").GetProperty("createArticle");
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());

        return payload.GetProperty("article").GetProperty("id").GetString()!;
    }
}
