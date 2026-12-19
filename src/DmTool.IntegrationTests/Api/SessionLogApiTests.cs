using System.Text.Json;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class SessionLogApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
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
