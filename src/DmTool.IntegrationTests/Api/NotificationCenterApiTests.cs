using System.Text.Json;
using System.Text.RegularExpressions;
using DmTool.Infrastructure.Mail;
using DmTool.Infrastructure.Persistence.Mail;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.IntegrationTests.RulePlugins;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Api;

public sealed partial class NotificationCenterApiTests(ImmediateMailApi factory) : IClassFixture<ImmediateMailApi>
{
    private const string Center =
        "notificationCenter { totalCount unreadCount notifications { id kind date isRead session { sessionId title isDeleted } } }";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ShowsReadsDeletesAndRestoresTheNotificationsOfTheViewer()
    {
        var (host, guest, _, campaignId) = await StartAsync();
        var moved = await CreateSessionAsync(host, campaignId, "Moved");
        await MutateAsync(host, "scheduleSession", new { id = moved, date = "2126-12-11T19:00:00" }, "session { id }");
        var cancelled = await CreateSessionAsync(host, campaignId, "Cancelled");
        await MutateAsync(host, "deleteSession", new { id = cancelled }, "id");

        Assert.Equal(0, (await CenterAsync(host)).GetProperty("totalCount").GetInt32());
        var center = await CenterAsync(guest);
        Assert.Equal((3, 3), Counts(center));
        Assert.Equal(["SESSION_CANCELLED", "SESSION_MOVED", "SESSION_CREATED"], Kinds(center));
        Assert.Equal([true, false, false], Notifications(center).Select(notification =>
            notification.GetProperty("session").GetProperty("isDeleted").GetBoolean()));
        Assert.Single(Notifications((await guest.GraphQLAsync(
                "{ notificationCenter(count: 1) { totalCount unreadCount notifications { id } } }"))
            .GetProperty("data").GetProperty("notificationCenter")));
        var old = await guest.GraphQLAsync("{ myNotifications { kind } }");
        Assert.Equal(
            ["SESSION_MOVED", "SESSION_CREATED"],
            old.GetProperty("data").GetProperty("myNotifications").EnumerateArray().Select(Kind));

        await MutateAsync(guest, "markNotificationsRead", new { sessionId = moved }, "notifications { id }");
        Assert.Equal((3, 1), Counts(await CenterAsync(guest)));

        var ids = Notifications(center).Select(notification => notification.GetProperty("id").GetString()!).ToArray();
        Assert.Empty(Ids(await MutateAsync(host, "deleteNotifications", new { ids }, "notificationIds")));
        Assert.Equal([ids[0]], Ids(await MutateAsync(guest, "deleteNotifications", new { ids = ids[..1] }, "notificationIds")));
        Assert.Equal((2, 0), Counts(await CenterAsync(guest)));
        var rest = Ids(await MutateAsync(guest, "deleteNotifications", new { }, "notificationIds"));
        Assert.Equivalent(ids[1..], rest, strict: true);
        Assert.Equal((0, 0), Counts(await CenterAsync(guest)));

        Assert.Empty(Ids(await MutateAsync(host, "restoreNotifications", new { ids }, "notificationIds")));
        Assert.Equivalent(
            rest, Ids(await MutateAsync(guest, "restoreNotifications", new { ids = rest }, "notificationIds")), strict: true);
        Assert.Equal((2, 0), Counts(await CenterAsync(guest)));
    }

    [Fact]
    public async Task ASessionThatIsPurgedAfterItsDeletionIsNeitherListedNorCounted()
    {
        var (host, guest, _, campaignId) = await StartAsync();
        var deleted = await CreateSessionAsync(host, campaignId, "Purged");
        await CreateSessionAsync(host, campaignId, "Kept");
        await MutateAsync(host, "deleteSession", new { id = deleted }, "id");
        Assert.Equal((2, 2), Counts(await CenterAsync(guest)));

        await factory.Database.GetCollection<SessionDocument>(SessionDocument.CollectionName)
            .DeleteOneAsync(session => session.Title == "Purged", Token);

        var center = await CenterAsync(guest);
        Assert.Equal(["SESSION_CREATED"], Kinds(center));
        Assert.Equal((1, 1), Counts(center));
    }

    [Fact]
    public async Task WhoIsNoLongerAMemberDoesNotSeeTheNotificationsOfTheCampaign()
    {
        var (host, guest, _, campaignId) = await StartAsync();
        await CreateSessionAsync(host, campaignId, "Session 1");
        Assert.Equal((1, 1), Counts(await CenterAsync(guest)));

        var userId = (await guest.GraphQLAsync(
                "query($id: ID!) { campaign(id: $id) { membership { members { userId isViewer } } } }", new { id = campaignId }))
            .GetProperty("data").GetProperty("campaign").GetProperty("membership").GetProperty("members").EnumerateArray()
            .Single(member => member.GetProperty("isViewer").GetBoolean()).GetProperty("userId").GetString();
        await MutateAsync(host, "removeCampaignMember", new { id = campaignId, userId }, "campaign { id }");

        Assert.Equal((0, 0), Counts(await CenterAsync(guest)));
    }

    [Fact]
    public async Task StoresTheMutedMailsAndRefusesAKindWithoutAMail()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());
        const string Selection = "preferences { mutedMails theme }";

        await MutateAsync(client, "updateMyPreferences", new { mutedMails = new[] { "SESSION_MOVED", "POLL_OPENED" } }, Selection);
        var kept = await MutateAsync(client, "updateMyPreferences", new { theme = "DARK" }, Selection);
        Assert.Equal(["POLL_OPENED", "SESSION_MOVED"], Muted(kept));

        var refused = await SendAsync(client, "updateMyPreferences", new { mutedMails = new[] { "DATE_PROPOSED" } }, Selection);
        Assert.Contains("no mail", refused.GetProperty("errors")[0].GetProperty("message").GetString(), StringComparison.Ordinal);
        Assert.Empty(Muted(await MutateAsync(client, "updateMyPreferences", new { mutedMails = Array.Empty<string>() }, Selection)));

        static IEnumerable<string?> Muted(JsonElement payload) =>
            payload.GetProperty("preferences").GetProperty("mutedMails").EnumerateArray().Select(kind => kind.GetString());
    }

    [Fact]
    public async Task ANewSessionEndsAsAMailWithAWorkingLink()
    {
        var (host, _, guestSubject, campaignId) = await StartAsync();
        var sessionId = await CreateSessionAsync(host, campaignId, "The heist");

        await new SessionMailDispatcher(
                factory.Services.GetRequiredService<IServiceScopeFactory>(), NullLogger<SessionMailDispatcher>.Instance)
            .DispatchDueAsync(Token);

        var mail = await factory.Database.GetCollection<OutgoingMailDocument>(OutgoingMailDocument.CollectionName)
            .Find(found => found.To == $"{guestSubject}@example.com")
            .SingleAsync(Token);
        Assert.Equal("New session “The heist”", mail.Subject);
        var link = SessionLink().Match(mail.Text);
        Assert.Equal(
            (campaignId, sessionId),
            (Uri.UnescapeDataString(link.Groups["campaign"].Value), Uri.UnescapeDataString(link.Groups["session"].Value)));
        Assert.Contains("/settings/notifications", mail.Text, StringComparison.Ordinal);
        Assert.Contains($"URL:{link.Value}", Unfolded(mail.Calendar!.Content), StringComparison.Ordinal);
    }

    [Fact]
    public async Task EveryMemberDownloadsTheDateAsACalendarFile()
    {
        var (host, guest, _, campaignId) = await StartAsync();
        var sessionId = await CreateSessionAsync(host, campaignId, "The heist");
        using var stranger = factory.CreateClientFor(Guid.NewGuid().ToString());

        var before = await CalendarAsync(guest, sessionId);
        await MutateAsync(host, "scheduleSession", new { id = sessionId, date = "2126-12-11T20:00:00" }, "session { id }");
        var after = await CalendarAsync(guest, sessionId);

        Assert.Contains("METHOD:PUBLISH\r\n", before, StringComparison.Ordinal);
        Assert.Contains("SEQUENCE:0\r\n", before, StringComparison.Ordinal);
        Assert.Contains("DTSTART:21261204T190000\r\n", before, StringComparison.Ordinal);
        Assert.Contains("SEQUENCE:1\r\n", after, StringComparison.Ordinal);
        Assert.Contains("DTSTART:21261211T200000\r\n", after, StringComparison.Ordinal);
        Assert.NotNull(await CalendarAsync(host, sessionId));
        Assert.Null(await CalendarAsync(stranger, sessionId));

        await MutateAsync(host, "clearSessionDate", new { id = sessionId }, "session { id }");
        Assert.Null(await CalendarAsync(guest, sessionId));
    }

    private static string Unfolded(string calendar) => calendar.Replace("\r\n ", string.Empty, StringComparison.Ordinal);

    private static async Task<string?> CalendarAsync(HttpClient client, string sessionId)
    {
        var node = (await client.GraphQLAsync(
                "query($id: ID!) { node(id: $id) { ... on Session { calendarFile } } }", new { id = sessionId }))
            .GetProperty("data").GetProperty("node");

        return node.ValueKind == JsonValueKind.Null || node.GetProperty("calendarFile").GetString() is not { } file
            ? null
            : Unfolded(file);
    }

    [GeneratedRegex(@"^https?://\S+/campaigns/(?<campaign>[^/\s]+)/sessions/(?<session>[^/\s]+)$", RegexOptions.Multiline)]
    private static partial Regex SessionLink();

    private static JsonElement[] Notifications(JsonElement center) => [.. center.GetProperty("notifications").EnumerateArray()];

    private static string? Kind(JsonElement notification) => notification.GetProperty("kind").GetString();

    private static IEnumerable<string?> Kinds(JsonElement center) => Notifications(center).Select(Kind);

    private static (int Total, int Unread) Counts(JsonElement center) =>
        (center.GetProperty("totalCount").GetInt32(), center.GetProperty("unreadCount").GetInt32());

    private static string[] Ids(JsonElement payload) =>
        [.. payload.GetProperty("notificationIds").EnumerateArray().Select(id => id.GetString()!)];

    private static async Task<JsonElement> CenterAsync(HttpClient client) =>
        (await client.GraphQLAsync($"{{ {Center} }}")).GetProperty("data").GetProperty("notificationCenter");

    private static async Task<string> CreateSessionAsync(HttpClient host, string campaignId, string title) =>
        (await MutateAsync(host, "createSession", new { campaignId, title, date = "2126-12-04T19:00:00" }, "session { id }"))
        .GetProperty("session").GetProperty("id").GetString()!;

    private static async Task<JsonElement> MutateAsync(HttpClient client, string mutation, object input, string selection)
    {
        var payload = await SendAsync(client, mutation, input, selection);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.GetRawText());

        return payload;
    }

    private static async Task<JsonElement> SendAsync(HttpClient client, string mutation, object input, string selection) =>
        (await client.GraphQLAsync(
            $$"""
            mutation($input: {{char.ToUpperInvariant(mutation[0])}}{{mutation[1..]}}Input!) {
              {{mutation}}(input: $input) { {{selection}} errors { ... on Error { message } } }
            }
            """,
            new { input }))
        .GetProperty("data").GetProperty(mutation);

    private async Task<(HttpClient Host, HttpClient Guest, string GuestSubject, string CampaignId)> StartAsync()
    {
        var guestSubject = Guid.NewGuid().ToString();
        var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var guest = factory.CreateClientFor(guestSubject, "Gus");
        var campaignId = await host.CreateCampaignAsync();
        var invited = await MutateAsync(
            host,
            "inviteToCampaign",
            new { id = campaignId, invitee = new { name = "Gus" }, role = "PLAYER" },
            "campaign { membership { invitations { token } } }");
        var token = invited.GetProperty("campaign").GetProperty("membership").GetProperty("invitations")[0]
            .GetProperty("token").GetString();
        await MutateAsync(guest, "acceptInvitation", new { token }, "invitation { viewerIsMember }");

        return (host, guest, guestSubject, campaignId);
    }
}
