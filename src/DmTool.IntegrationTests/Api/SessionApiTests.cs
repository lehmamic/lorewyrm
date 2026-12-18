using System.Text.Json;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Api;

public sealed class SessionApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Fields =
        """
        id title status date canReopenPoll viewerCanEdit viewerCanVote
        proposals { proposalId date proposedBy { displayName } votes { userId vote } }
        plan { prepTasks { taskId text isDone } guestWorld { worldId name } }
        """;

    [Fact]
    public async Task RunsADatePollFromTheRhythmToTheFixedDate()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var campaignId = await host.CreateCampaignAsync();
        await JoinAsync(host, guest, campaignId);
        await host.GraphQLAsync(
            "mutation($input: ChangeCampaignRhythmInput!) { changeCampaignRhythm(input: $input) { campaign { id } } }",
            new { input = new { id = campaignId, rhythm = new { kind = "WEEKLY", slots = new[] { new { day = "FRIDAY", time = "19:00:00", weeks = Array.Empty<string>() } } } } });

        var free = (await host.GraphQLAsync(
                """query($id: ID!) { campaign(id: $id) { freeSessionDates(after: "2026-12-01T09:00:00", first: 2) } }""",
                new { id = campaignId }))
            .GetProperty("data").GetProperty("campaign").GetProperty("freeSessionDates")
            .EnumerateArray().Select(date => date.GetString()!).ToArray();
        Assert.Equal(["2026-12-04T19:00:00", "2026-12-11T19:00:00"], free);

        var created = await MutateAsync(host, "createSession", new { campaignId, title = "Session 1" });
        var id = created.GetProperty("id").GetString()!;
        Assert.Equal("DRAFT", created.GetProperty("status").GetString());
        await MutateAsync(host, "changeSessionPrepTasks", new { id, tasks = new[] { new { text = "Print maps", isDone = false } } });
        var poll = await MutateAsync(host, "openDatePoll", new { id, dates = free });
        var first = poll.GetProperty("proposals")[0].GetProperty("proposalId").GetString()!;

        var voted = await MutateAsync(guest, "voteOnDate", new { id, proposalId = first, vote = "YES" });
        Assert.Equal("YES", voted.GetProperty("proposals")[0].GetProperty("votes")[0].GetProperty("vote").GetString());
        Assert.Equal(JsonValueKind.Null, voted.GetProperty("plan").ValueKind);
        var proposed = await MutateAsync(guest, "proposeDate", new { id, date = "2026-12-05T14:00:00" });
        Assert.Equal("Gus", proposed.GetProperty("proposals")[1].GetProperty("proposedBy").GetProperty("displayName").GetString());

        var fixedSession = await MutateAsync(host, "fixSessionDate", new { id, proposalId = first });
        Assert.Equal(
            ("SCHEDULED", free[0]),
            (fixedSession.GetProperty("status").GetString(), fixedSession.GetProperty("date").GetString()));
        Assert.Equal("Print maps", fixedSession.GetProperty("plan").GetProperty("prepTasks")[0].GetProperty("text").GetString());

        Assert.Equal(["DATE_PROPOSED"], (await NotificationsAsync(host)).Select(Kind));
        var told = await NotificationsAsync(guest);
        Assert.Equal(["DATE_FIXED", "POLL_OPENED"], told.Select(Kind).Order());
        var read = await guest.GraphQLAsync(
            "mutation { markNotificationsRead(input: {}) { notifications { isRead } } }");
        Assert.All(
            read.GetProperty("data").GetProperty("markNotificationsRead").GetProperty("notifications").EnumerateArray(),
            notification => Assert.True(notification.GetProperty("isRead").GetBoolean()));

        var mine = await guest.GraphQLAsync("{ mySessions { title campaign { campaignId } } }");
        Assert.Equal(
            campaignId,
            Assert.Single(mine.GetProperty("data").GetProperty("mySessions").EnumerateArray())
                .GetProperty("campaign").GetProperty("campaignId").GetString());
    }

    [Fact]
    public async Task DeletesAndRestoresASession()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaignId = await host.CreateCampaignAsync();
        var id = (await MutateAsync(host, "createSession", new { campaignId, title = "One", date = "2026-12-04T19:00:00" }))
            .GetProperty("id").GetString()!;

        await host.GraphQLAsync("mutation($id: ID!) { deleteSession(input: { id: $id }) { id } }", new { id });
        var gone = await host.GraphQLAsync("query($id: ID!) { node(id: $id) { id } }", new { id });
        Assert.Equal(JsonValueKind.Null, gone.GetProperty("data").GetProperty("node").ValueKind);

        Assert.Equal("SCHEDULED", (await MutateAsync(host, "restoreSession", new { id })).GetProperty("status").GetString());
    }

    private static string? Kind(JsonElement notification) => notification.GetProperty("kind").GetString();

    private static async Task<JsonElement[]> NotificationsAsync(HttpClient client) =>
    [
        .. (await client.GraphQLAsync("{ myNotifications { id kind date isRead actorName session { sessionId title } } }"))
            .GetProperty("data").GetProperty("myNotifications").EnumerateArray(),
    ];

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, object input)
    {
        var result = await client.GraphQLAsync(
            $$"""
            mutation($input: {{char.ToUpperInvariant(mutation[0])}}{{mutation[1..]}}Input!) {
              {{mutation}}(input: $input) { session { {{Fields}} } errors { ... on Error { message } } }
            }
            """,
            new { input });

        Assert.True(result.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Object, result.GetRawText());
        var payload = data.GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.GetRawText());
        return payload.GetProperty("session");
    }

    private static async Task JoinAsync(HttpClient host, HttpClient guest, string campaignId)
    {
        var invited = await host.GraphQLAsync(
            """
            mutation($input: InviteToCampaignInput!) {
              inviteToCampaign(input: $input) { campaign { membership { invitations { token } } } }
            }
            """,
            new { input = new { id = campaignId, invitee = new { name = "Gus" }, role = "PLAYER" } });
        var token = invited.GetProperty("data").GetProperty("inviteToCampaign").GetProperty("campaign")
            .GetProperty("membership").GetProperty("invitations")[0].GetProperty("token").GetString();
        await guest.GraphQLAsync(
            "mutation($token: String!) { acceptInvitation(input: { token: $token }) { invitation { viewerIsMember } } }",
            new { token });
    }
}
