using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class PlayedSceneApiTests(SharedApi factory)
{
    [Fact]
    public async Task APlayedSessionMarksItsScenesForTheGameMasterOnly()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await host.CreateCampaignAsync();
        await factory.JoinAsync(campaignId, player);
        var scene = (await MutateAsync(host, "createArticle", "article { id }", new { campaignId, name = "The pier", category = "SCENE" }))
            .GetProperty("article").GetProperty("id").GetString()!;
        await MutateAsync(host, "setArticleStatus", "article { id }", new { id = scene, status = "PUBLISHED" });
        var session = (await MutateAsync(
                host, "createSession", "session { id }", new { campaignId, title = "One", date = "2026-12-04T19:00:00" }))
            .GetProperty("session").GetProperty("id").GetString();
        await MutateAsync(host, "changeSessionPath", "session { id }", new { id = session, steps = new[] { new { sceneId = scene } } });

        await MutateAsync(host, "markSessionPlayed", "session { id }", new { id = session });

        var (article, summary) = await ReadAsync(host, campaignId, scene);
        Assert.True(article.GetProperty("isPlayed").GetBoolean());
        Assert.Equal(JsonValueKind.String, article.GetProperty("playedAt").ValueKind);
        Assert.True(summary.GetProperty("isPlayed").GetBoolean());

        var (seen, listed) = await ReadAsync(player, campaignId, scene);
        Assert.All([seen, listed], answer => Assert.Equal(
            (JsonValueKind.Null, JsonValueKind.Null),
            (answer.GetProperty("isPlayed").ValueKind, answer.GetProperty("playedAt").ValueKind)));

        var unmarked = await MutateAsync(host, "setArticlePlayed", "article { isPlayed playedAt }", new { id = scene, isPlayed = false });
        Assert.False(unmarked.GetProperty("article").GetProperty("isPlayed").GetBoolean());
    }

    private static async Task<(JsonElement Article, JsonElement Summary)> ReadAsync(HttpClient client, string campaignId, string articleId)
    {
        var data = (await client.GraphQLAsync(
                """
                query($campaign: ID!, $article: ID!) {
                  article: node(id: $article) { ... on Article { isPlayed playedAt } }
                  campaign(id: $campaign) { articles { isPlayed playedAt } }
                }
                """,
                new { campaign = campaignId, article = articleId }))
            .GetProperty("data");
        return (data.GetProperty("article"), Assert.Single(data.GetProperty("campaign").GetProperty("articles").EnumerateArray()));
    }

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, string selection, object input)
    {
        var type = char.ToUpperInvariant(mutation[0]) + mutation[1..];
        var result = await client.GraphQLAsync(
            $$"""mutation($input: {{type}}Input!) { {{mutation}}(input: $input) { {{selection}} } }""",
            new { input });
        return result.GetProperty("data").GetProperty(mutation);
    }
}
