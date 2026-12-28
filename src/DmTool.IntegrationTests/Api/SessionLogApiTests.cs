using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class SessionLogApiTests(SharedApi factory)
{
    private const string Fields =
        "id kind text secret isReleased isSecretReleased viewerCanEdit author { displayName isViewer } character { name }";

    [Fact]
    public async Task PlayersReadTheGameMasterLogStepByStep()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var sessionId = await CreateSessionAsync(host, guest);
        var id = (await MutateAsync(
                host, "addSessionLog", new { sessionId, kind = "GAME_MASTER", text = "The bridge fell", secret = "The baron did it" }))
            .GetProperty("id").GetString()!;

        Assert.Empty(await LogsAsync(guest, sessionId));
        Assert.Equal("NOT_FOUND", await RefusalAsync(guest, "deleteSessionLog", new { id }));

        await ChangeSessionAsync(host, "markSessionPlayed", sessionId);
        var seen = Assert.Single(await LogsAsync(guest, sessionId));
        Assert.Equal("The bridge fell", seen.GetProperty("text").GetString());
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("secret").ValueKind);
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("isSecretReleased").ValueKind);
        Assert.Equal("Hanna", seen.GetProperty("author").GetProperty("displayName").GetString());
        Assert.Equal("FORBIDDEN", await RefusalAsync(guest, "deleteSessionLog", new { id }));

        await MutateAsync(host, "setSessionLogSecretRelease", new { id, isReleased = true });
        Assert.Equal("The baron did it", Assert.Single(await LogsAsync(guest, sessionId)).GetProperty("secret").GetString());

        await ChangeSessionAsync(host, "reopenPlayedSession", sessionId);
        Assert.Empty(await LogsAsync(guest, sessionId));
    }

    [Fact]
    public async Task APlayerWritesReleasesDeletesAndRestoresAnEntry()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var sessionId = await CreateSessionAsync(host, guest);
        var id = (await MutateAsync(guest, "addSessionLog", new { sessionId, kind = "DIARY", text = "Dear diary" }))
            .GetProperty("id").GetString()!;

        Assert.Empty(await LogsAsync(host, sessionId));
        await MutateAsync(guest, "updateSessionLog", new { id, kind = "SUMMARY", text = "Short" });
        await MutateAsync(guest, "setSessionLogRelease", new { id, isReleased = true });
        var seen = Assert.Single(await LogsAsync(host, sessionId));
        Assert.Equal(
            ("SUMMARY", "Short", false),
            (seen.GetProperty("kind").GetString(), seen.GetProperty("text").GetString(), seen.GetProperty("viewerCanEdit").GetBoolean()));

        await guest.GraphQLAsync("mutation($id: ID!) { deleteSessionLog(input: { id: $id }) { id } }", new { id });
        Assert.Empty(await LogsAsync(guest, sessionId));
        Assert.True((await MutateAsync(guest, "restoreSessionLog", new { id })).GetProperty("isReleased").GetBoolean());
    }

    [Fact]
    public async Task NewSessionLogsShowWhatOthersSharedAndNeverASecret()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Sol");
        var sessionId = await CreateSessionAsync(host, guest);
        await MutateAsync(
            host, "addSessionLog", new { sessionId, kind = "GAME_MASTER", text = "The bridge fell", secret = "The baron did it" });
        var diary = (await MutateAsync(guest, "addSessionLog", new { sessionId, kind = "DIARY", text = "Dear diary" }))
            .GetProperty("id").GetString()!;
        Assert.Empty(await NewLogsAsync(host));

        await MutateAsync(guest, "setSessionLogRelease", new { id = diary, isReleased = true });
        await ChangeSessionAsync(host, "markSessionPlayed", sessionId);

        var ofHost = Assert.Single(await NewLogsAsync(host));
        Assert.Equal(
            (diary, "DIARY", "Dear diary", sessionId, "Session 1", "Gus"),
            (ofHost.GetProperty("logId").GetString(), ofHost.GetProperty("kind").GetString(),
                ofHost.GetProperty("text").GetString(), ofHost.GetProperty("sessionId").GetString(),
                ofHost.GetProperty("sessionTitle").GetString(),
                ofHost.GetProperty("author").GetProperty("displayName").GetString()));
        var ofGuest = Assert.Single(await NewLogsAsync(guest));
        Assert.Equal("The bridge fell", ofGuest.GetProperty("text").GetString());
        Assert.DoesNotContain("The baron did it", ofGuest.GetRawText(), StringComparison.Ordinal);
        Assert.Empty(await NewLogsAsync(stranger));
    }

    [Fact]
    public async Task TheStoryTellsThePlayedSessionsInPages()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString(), "Sol");
        var campaignId = await host.CreateCampaignAsync();
        await factory.JoinAsync(campaignId, guest);
        List<string> sessions = [];
        foreach (var day in new[] { 4, 11 })
        {
            var created = await host.GraphQLAsync(
                "mutation($input: CreateSessionInput!) { createSession(input: $input) { session { id } } }",
                new { input = new { campaignId, title = $"Day {day}", date = $"2026-12-{day:00}T19:00:00" } });
            sessions.Add(created.GetProperty("data").GetProperty("createSession").GetProperty("session").GetProperty("id").GetString()!);
            await ChangeSessionAsync(host, "markSessionPlayed", sessions[^1]);
        }

        var logId = (await MutateAsync(
                host, "addSessionLog", new { sessionId = sessions[0], kind = "GAME_MASTER", text = "The bridge fell", secret = "The baron did it" }))
            .GetProperty("id").GetString();

        var first = await StoryAsync(guest, campaignId, "first: 1");
        Assert.True(first.GetProperty("pageInfo").GetProperty("hasNextPage").GetBoolean());
        Assert.Equal("Day 11", Assert.Single(first.GetProperty("nodes").EnumerateArray()).GetProperty("title").GetString());

        var cursor = first.GetProperty("pageInfo").GetProperty("endCursor").GetString();
        var next = await StoryAsync(guest, campaignId, $"first: 1, after: \"{cursor}\"");
        Assert.False(next.GetProperty("pageInfo").GetProperty("hasNextPage").GetBoolean());
        var told = Assert.Single(next.GetProperty("nodes").EnumerateArray());
        Assert.Equal(sessions[0], told.GetProperty("sessionId").GetString());
        var entry = Assert.Single(told.GetProperty("entries").EnumerateArray());
        Assert.Equal(logId, entry.GetProperty("logId").GetString());
        Assert.Equal(JsonValueKind.Null, entry.GetProperty("secret").ValueKind);

        var ofHost = await StoryAsync(host, campaignId, "oldestFirst: true, kind: GAME_MASTER");
        Assert.Contains("The baron did it", ofHost.GetRawText(), StringComparison.Ordinal);
        var asPlayers = await StoryAsync(host, campaignId, "asPlayers: true");
        Assert.DoesNotContain("The baron did it", asPlayers.GetRawText(), StringComparison.Ordinal);

        var rest = await host.GraphQLAsync(
            """query($id: ID!) { node(id: $id) { ... on Campaign { storyCharacters { characterId name } linkTargets(asPlayers: true) { name } } } }""",
            new { id = campaignId });
        Assert.Equal(0, rest.GetProperty("data").GetProperty("node").GetProperty("storyCharacters").GetArrayLength());
        Assert.Equal(0, rest.GetProperty("data").GetProperty("node").GetProperty("linkTargets").GetArrayLength());

        var unknown = await stranger.GraphQLAsync(
            """query($id: ID!) { node(id: $id) { ... on Campaign { story { nodes { title } } } } }""", new { id = campaignId });
        Assert.Equal(JsonValueKind.Null, unknown.GetProperty("data").GetProperty("node").ValueKind);
    }

    private static async Task<JsonElement> StoryAsync(HttpClient client, string campaignId, string arguments) =>
        (await client.GraphQLAsync(
            $$"""
            query($id: ID!) {
              node(id: $id) {
                ... on Campaign {
                  story({{arguments}}) {
                    nodes { sessionId title date entries { logId kind text secret isReleased isSecretReleased createdAt author { displayName } character { name } } }
                    pageInfo { hasNextPage endCursor }
                  }
                }
              }
            }
            """,
            new { id = campaignId }))
        .GetProperty("data").GetProperty("node").GetProperty("story");

    private static async Task<JsonElement[]> NewLogsAsync(HttpClient client) =>
    [
        .. (await client.GraphQLAsync(
                "{ newSessionLogs { logId kind text sharedSince sessionId sessionTitle author { displayName } character { name } campaign { name } } }",
                new { }))
            .GetProperty("data").GetProperty("newSessionLogs").EnumerateArray(),
    ];

    private async Task<string> CreateSessionAsync(HttpClient host, HttpClient guest)
    {
        var campaignId = await host.CreateCampaignAsync();
        await factory.JoinAsync(campaignId, guest);
        var created = await host.GraphQLAsync(
            "mutation($input: CreateSessionInput!) { createSession(input: $input) { session { id } } }",
            new { input = new { campaignId, title = "Session 1", date = "2026-12-04T19:00:00" } });

        return created.GetProperty("data").GetProperty("createSession").GetProperty("session").GetProperty("id").GetString()!;
    }

    private static async Task ChangeSessionAsync(HttpClient client, string mutation, string id) =>
        await client.GraphQLAsync($$"""mutation($id: ID!) { {{mutation}}(input: { id: $id }) { session { id } } }""", new { id });

    private static async Task<JsonElement[]> LogsAsync(HttpClient client, string id) =>
    [
        .. (await client.GraphQLAsync(
                $$"""query($id: ID!) { node(id: $id) { ... on Session { logs { {{Fields}} } } } }""", new { id }))
            .GetProperty("data").GetProperty("node").GetProperty("logs").EnumerateArray(),
    ];

    private static async Task<string?> RefusalAsync(HttpClient client, string mutation, object input)
    {
        var result = await client.GraphQLAsync(
            $$"""mutation($input: {{InputOf(mutation)}}!) { {{mutation}}(input: $input) { __typename } }""",
            new { input },
            allowErrors: true);

        return result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString();
    }

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, object input)
    {
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{InputOf(mutation)}}!) {
              {{mutation}}(input: $input) { sessionLog { {{Fields}} } errors { ... on Error { message } } }
            }
            """,
            new { input });

        Assert.True(result.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Object, result.GetRawText());
        var payload = data.GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.GetRawText());
        return payload.GetProperty("sessionLog");
    }

    private static string InputOf(string mutation) => $"{char.ToUpperInvariant(mutation[0])}{mutation[1..]}Input";
}
