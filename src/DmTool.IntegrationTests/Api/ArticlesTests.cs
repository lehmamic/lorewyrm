using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class ArticlesTests(SharedApi factory)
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
                    references = new[] { new { field = "location", targetId = town } },
                },
            });
        var article = updated.GetProperty("data").GetProperty("updateArticle").GetProperty("article");
        Assert.Equal("DRAFT", article.GetProperty("status").GetString());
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
    public async Task PlayersReadOnlyPublishedArticlesOfTheCampaignAndItsWorld()
    {
        using var gameMaster = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await CreateCampaignAsync(gameMaster);
        await factory.JoinAsync(campaignId, player);
        var worldId = (await gameMaster.GraphQLAsync(
                "query($id: ID!) { campaign(id: $id) { world { worldId } } }", new { id = campaignId }))
            .GetProperty("data").GetProperty("campaign").GetProperty("world").GetProperty("worldId").GetString()!;
        var plot = await CreateArticleAsync(gameMaster, new { campaignId, name = "Hidden plot", category = "PLOT" });
        var scene = await CreateArticleAsync(
            gameMaster, new { campaignId, name = "The pier", category = "SCENE", parentId = plot, sourceKey = "hidden:pier" });
        var coast = await CreateArticleAsync(gameMaster, new { worldId, name = "Hidden coast", category = "GEOGRAPHY" });
        var town = await CreateArticleAsync(
            gameMaster, new { worldId, name = "Port Lantern", category = "SETTLEMENT", parentId = coast });

        var before = await ReadEverythingAsync(player, campaignId, worldId, [plot, scene, coast, town]);
        Assert.All(before.GetProperty("nodes").EnumerateArray(), node => Assert.Equal(JsonValueKind.Null, node.ValueKind));
        Assert.DoesNotContain("The pier", before.ToString(), StringComparison.Ordinal);
        Assert.DoesNotContain("Port Lantern", before.ToString(), StringComparison.Ordinal);

        var npc = await CreateArticleAsync(gameMaster, new { campaignId, name = "Hidden spy", category = "PERSON" });
        foreach (var id in new[] { plot, scene, coast, town, npc })
        {
            Assert.Equal("READY", await SetStatusAsync(gameMaster, id, "READY"));
        }

        var ready = await ReadEverythingAsync(player, campaignId, worldId, [plot, scene, coast, town, npc]);
        Assert.All(ready.GetProperty("nodes").EnumerateArray(), node => Assert.Equal(JsonValueKind.Null, node.ValueKind));
        Assert.Empty(Names(ready.GetProperty("campaign").GetProperty("articles")));
        Assert.Empty(Names(ready.GetProperty("campaign").GetProperty("worldArticles")));
        Assert.Empty(Names(ready.GetProperty("campaign").GetProperty("npcs")));
        Assert.Empty(Names(ready.GetProperty("campaign").GetProperty("linkTargets")));
        Assert.Empty(Names(ready.GetProperty("world").GetProperty("articles")));
        Assert.Empty(Names(ready.GetProperty("world").GetProperty("linkTargets")));

        Assert.Equal("PUBLISHED", await SetStatusAsync(gameMaster, scene, "PUBLISHED"));
        Assert.Equal("PUBLISHED", await SetStatusAsync(gameMaster, town, "PUBLISHED"));

        var seen = await ReadEverythingAsync(player, campaignId, worldId, [plot, scene, coast, town]);
        Assert.Equal(
            [JsonValueKind.Null, JsonValueKind.Object, JsonValueKind.Null, JsonValueKind.Object],
            seen.GetProperty("nodes").EnumerateArray().Select(node => node.ValueKind));
        Assert.DoesNotContain("hidden", seen.ToString(), StringComparison.OrdinalIgnoreCase);
        var campaign = seen.GetProperty("campaign");
        Assert.Equal(["The pier"], Names(campaign.GetProperty("articles")));
        Assert.Equal(JsonValueKind.Null, campaign.GetProperty("articles")[0].GetProperty("parentId").ValueKind);
        Assert.Equal(["Port Lantern"], Names(campaign.GetProperty("worldArticles")));
        Assert.Equal(["Port Lantern"], Names(seen.GetProperty("world").GetProperty("articles")));
        Assert.Equal(["Port Lantern", "The pier"], Names(campaign.GetProperty("linkTargets")).Order());
        Assert.Equal(["Port Lantern"], Names(seen.GetProperty("world").GetProperty("linkTargets")));

        var refused = await player.GraphQLAsync(
            "mutation($input: SetArticleStatusInput!) { setArticleStatus(input: $input) { article { id } } }",
            new { input = new { id = plot, status = "PUBLISHED" } },
            allowErrors: true);
        Assert.True(refused.TryGetProperty("errors", out _), refused.ToString());
    }

    [Fact]
    public async Task AnOlderClientStillSavesWithCanonAndNeverPublishes()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        var worldId = await CreateWorldAsync(client);
        var id = await CreateArticleAsync(client, new { worldId, name = "Coast", category = "GEOGRAPHY" });

        Assert.Equal("DRAFT", await SaveAsync("PUBLISHED"));
        Assert.Equal("STUB", await SaveAsync("STUB"));
        Assert.Equal("STUB", await SaveAsync("PUBLISHED"));
        Assert.Equal("DRAFT", await SaveAsync("CANON"));
        Assert.Equal("DRAFT", await SetStatusAsync(client, id, "CANON"));
        await SetStatusAsync(client, id, "PUBLISHED");
        Assert.Equal("PUBLISHED", await SaveAsync("PUBLISHED"));
        Assert.Equal("DRAFT", await SaveAsync("CANON"));

        async Task<string?> SaveAsync(string status)
        {
            var result = await client.GraphQLAsync(
                "mutation($input: UpdateArticleInput!) { updateArticle(input: $input) { article { status } } }",
                new { input = new { id, name = "Coast", category = "GEOGRAPHY", status, references = Array.Empty<object>() } });
            return result.GetProperty("data").GetProperty("updateArticle").GetProperty("article").GetProperty("status").GetString();
        }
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

    private static async Task<JsonElement> ReadEverythingAsync(
        HttpClient client, string campaignId, string worldId, string[] ids) =>
        (await client.GraphQLAsync(
            """
            query($campaign: ID!, $world: ID!, $ids: [ID!]!) {
              nodes(ids: $ids) { ... on Article { name parentId sourceKey references { target { name } } transitions { condition } } }
              campaign(id: $campaign) {
                articles { name parentId sourceKey } worldArticles { name parentId sourceKey } npcs { name } linkTargets { name }
              }
              world: node(id: $world) { ... on World { articles { name parentId sourceKey } linkTargets { name } } }
            }
            """,
            new { campaign = campaignId, world = worldId, ids })).GetProperty("data");

    private static IEnumerable<string> Names(JsonElement items) =>
        items.EnumerateArray().Select(item => item.GetProperty("name").GetString()!);

    private static async Task<string?> SetStatusAsync(HttpClient client, string id, string status) =>
        (await client.GraphQLAsync(
            "mutation($input: SetArticleStatusInput!) { setArticleStatus(input: $input) { article { status } } }",
            new { input = new { id, status } }))
        .GetProperty("data").GetProperty("setArticleStatus").GetProperty("article").GetProperty("status").GetString();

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
