using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Logs;
using DmTool.Application.Sessions.Queries.ListNewSessionLogs;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Sessions;

public sealed class NewSessionLogHandlerTests
{
    private static readonly Instant Now = WorldFactory.CreatedAt + Duration.FromDays(100);

    private readonly HandlerContext _context = new();
    private readonly InMemorySessionRepository _sessions = new();
    private readonly InMemorySessionLogRepository _logs = new();
    private readonly UserId _host;
    private readonly UserId _coHost;
    private readonly UserId _player;
    private readonly Campaign _campaign;
    private readonly Session _session;

    public NewSessionLogHandlerTests()
    {
        _context.Clock.Now = Now;
        _host = _context.SignedIn;
        _coHost = _context.Has(new UserFaker().Generate()).Id;
        _player = _context.Has(new UserFaker().Generate()).Id;
        var campaign = CampaignFactory.Start(_context.Has(WorldFactory.Own(_host)), _host);
        _campaign = _context.Has(CampaignFactory.With(
            campaign,
            CampaignMembers.StartedBy(_host)
                .With(_coHost, CampaignRole.GameMaster)
                .With(_player, CampaignRole.Player)));
        _context.Campaigns.ListForMemberAsync(_host, CancellationToken.None).ReturnsForAnyArgs(call =>
            new[] { _host, _coHost, _player }.Contains(call.Arg<UserId>())
                ? [_campaign]
                : []);
        _session = _sessions.Seed(Session.Create(_campaign.Id, "Session 1", new LocalDateTime(2026, 12, 4, 19, 0), Ago(90)));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ShowsTheFiveNewestEntriesOfOthersSharedInTheLastThirtyDays()
    {
        await EntryAsync("too old", released: Ago(30) - Duration.FromSeconds(1));
        await EntryAsync("on the border", released: Ago(30));
        foreach (var day in new[] { 9, 1, 5, 3 })
        {
            await EntryAsync($"day {day}", released: Ago(day));
        }

        await EntryAsync("unreleased", released: null);
        await EntryAsync("own", released: Ago(0), author: _host);

        Assert.Equal(["day 1", "day 3", "day 5", "day 9", "on the border"], await TextsAsync());

        await EntryAsync("newest", released: Ago(0));
        Assert.Equal(["newest", "day 1", "day 3", "day 5", "day 9"], await TextsAsync());
    }

    [Fact]
    public async Task ARowNamesWhoWroteItWhereAndSinceWhen()
    {
        await EntryAsync("Hello", released: Ago(2));

        var row = Assert.Single(await ListAsync());

        Assert.Equal(
            (SessionLogKind.Diary, _player.Value, false, "Hello", Ago(2), "Session 1", _campaign.Name),
            (row.Kind, row.Author.UserId, row.Author.IsViewer, row.Text, row.SharedSince, row.Session.Name, row.Campaign.Name));
        Assert.NotNull(row.Author.DisplayName);
    }

    [Fact]
    public async Task AnotherGameMasterReadsTheTextButNeverTheSecretAndNothingOfAnUnplayedSession()
    {
        await LogAsync("Open", "Hidden");
        _context.SignedIn = _coHost;
        Assert.Empty(await ListAsync());

        MarkPlayed(Ago(1));
        var row = Assert.Single(await ListAsync());

        Assert.Equal(("Open", Ago(1)), (row.Text, row.SharedSince));
        Assert.DoesNotContain("Hidden", row.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task OfLogsOpenedByTheSameSessionTheOneWrittenLastComesFirst()
    {
        await LogAsync("first", null, created: Ago(80));
        await LogAsync("last", null, created: Ago(70));
        await LogAsync("second", null, created: Ago(75));
        MarkPlayed(Ago(1));
        _context.SignedIn = _player;

        Assert.Equal(["last", "second", "first"], await TextsAsync());
    }

    [Fact]
    public async Task ShowsTheFiveNewestUnlessMoreAreAskedFor()
    {
        for (var index = 0; index < 7; index++)
        {
            await EntryAsync($"entry {index}", released: Ago(index + 1));
        }

        _context.SignedIn = _host;

        Assert.Equal(["entry 0", "entry 1", "entry 2", "entry 3", "entry 4"], await TextsAsync());
        Assert.Equal(6, (await ListAsync(6)).Count);
    }

    [Fact]
    public async Task AReleasedSecretWithoutTextLeavesThePreviewEmpty()
    {
        var log = await LogAsync(null, "Hidden");
        MarkPlayed(Ago(1));
        _context.SignedIn = _player;
        Assert.Empty(await ListAsync());

        log.SetSecretRelease(true, Ago(0));

        var row = Assert.Single(await ListAsync());
        Assert.Equal("", row.Text);
        Assert.DoesNotContain("Hidden", row.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task NothingOfADeletedSessionOrForAStranger()
    {
        await EntryAsync("x", released: Ago(1));
        _context.SignedIn = UserId.New();
        Assert.Empty(await ListAsync());

        _context.SignedIn = _host;
        _session.Delete(Now);
        _sessions.Seed(_session);

        Assert.Empty(await ListAsync());
    }

    private static Instant Ago(int days) => Now - Duration.FromDays(days);

    private void MarkPlayed(Instant at)
    {
        _session.MarkPlayed(at);
        _sessions.Seed(_session);
    }

    private async Task EntryAsync(string text, Instant? released, UserId? author = null)
    {
        var entry = SessionLog.Create(_session, author ?? _player, SessionLogKind.Diary, text, null, null, Ago(80));
        if (released is { } at)
        {
            entry.SetRelease(true, at);
        }

        await _logs.AddAsync(entry, Token);
    }

    private async Task<SessionLog> LogAsync(string? text, string? secret, Instant? created = null)
    {
        var log = SessionLog.Create(_session, _host, SessionLogKind.GameMaster, text, secret, null, created ?? Ago(80));
        await _logs.AddAsync(log, Token);

        return log;
    }

    private async Task<IReadOnlyList<string>> TextsAsync() => [.. (await ListAsync()).Select(row => row.Text)];

    private async Task<IReadOnlyList<NewSessionLogResponse>> ListAsync(int limit = ListNewSessionLogsQuery.DefaultLimit)
    {
        var access = new SessionLogAccess(
            _sessions, new SessionAccess(_context.Campaigns), _context.Characters, _context.CurrentUser);
        var responses = new SessionLogResponses(
            _context.Users, _context.Characters, access, _context.CurrentUser, _context.Policy);

        return await new ListNewSessionLogsQueryHandler(
                _context.Campaigns, _sessions, _logs, access, responses, _context.CurrentUser, _context.Policy, _context.Clock)
            .Handle(new ListNewSessionLogsQuery(limit), Token);
    }
}
