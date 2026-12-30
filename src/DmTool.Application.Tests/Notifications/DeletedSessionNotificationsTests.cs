using DmTool.Application.Notifications;
using DmTool.Application.Notifications.Commands.DeleteNotifications;
using DmTool.Application.Notifications.Commands.MarkNotificationsRead;
using DmTool.Application.Notifications.Queries.GetNotificationCenter;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Commands.ClearSessionDate;
using DmTool.Application.Sessions.Commands.CreateSession;
using DmTool.Application.Sessions.Commands.DeleteSession;
using DmTool.Application.Sessions.Commands.MarkSessionPlayed;
using DmTool.Application.Sessions.Commands.OpenDatePoll;
using DmTool.Application.Sessions.Commands.RestoreSession;
using DmTool.Application.Sessions.Commands.ScheduleSession;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Application.Tests.Notifications;

public sealed class DeletedSessionNotificationsTests
{
    private static readonly LocalDateTime Friday = new(2126, 12, 6, 19, 0);
    private static readonly LocalDateTime NextFriday = new(2126, 12, 13, 19, 0);
    private static readonly Duration Moment = Duration.FromMinutes(1);
    private static readonly Duration Quiet = SessionMailOptions.DefaultQuietPeriod;

    private readonly HandlerContext _context = new();
    private readonly UserId _host;
    private readonly UserId _partner;
    private readonly UserId _mira;
    private readonly UserId _tom;
    private readonly Campaign _campaign;

    public DeletedSessionNotificationsTests()
    {
        _host = _context.Has(new UserFaker().Generate()).Id;
        _partner = _context.Has(new UserFaker().Generate()).Id;
        _mira = _context.Has(new UserFaker().Generate()).Id;
        _tom = _context.Has(new UserFaker().Generate()).Id;
        _context.SignedIn = _host;
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_context.Has(WorldFactory.Own(_host)), _host),
            CampaignMembers.StartedBy(_host)
                .With(_partner, CampaignRole.GameMaster)
                .With(_mira, CampaignRole.Player)
                .With(_tom, CampaignRole.Player)));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task WhoKnewOfADeletedSessionReadsOnlyThatItIsCancelled()
    {
        var session = await CreateAsync(Friday);
        await ScheduleAsync(session, NextFriday);
        Pass(Quiet);
        await DeleteAsync(session);

        await AssertBellAsync(_mira, unread: 1, (NotificationKind.SessionCancelled, NextFriday));
        await AssertBellAsync(_partner, unread: 1, (NotificationKind.SessionCancelled, NextFriday));
        await AssertBellAsync(_host, unread: 0);
    }

    [Fact]
    public async Task ASessionThatIsDeletedInTheQuietPeriodLeavesNothing()
    {
        var session = await CreateAsync(Friday);
        Pass(Quiet - Moment);
        await DeleteAsync(session);

        await AssertBellAsync(_mira, unread: 0);

        // Neither time nor opening the bell turns the hidden news into something that was known
        Pass(Quiet);
        await OpenBellAsync(_mira);
        await AssertBellAsync(_mira, unread: 0);
    }

    [Fact]
    public async Task WhoHasReadTheNewsInTheQuietPeriodReadsThatTheSessionIsCancelled()
    {
        var session = await CreateAsync(Friday);
        await OpenBellAsync(_mira);
        Pass(Moment);
        await DeleteAsync(session);

        await AssertBellAsync(_mira, unread: 1, (NotificationKind.SessionCancelled, Friday));
        await AssertBellAsync(_tom, unread: 0);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ADeletedPollIsCancelledOnlyForWhoKnewOfIt(bool isKnown)
    {
        var session = await CreateAsync(null);
        await OpenPollAsync(session);
        Pass(isKnown ? Quiet : Moment);
        await DeleteAsync(session);

        await AssertBellAsync(
            _mira, unread: isKnown ? 1 : 0, isKnown ? [(NotificationKind.SessionCancelled, null)] : []);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ADeletionThatIsUndoneInTheQuietPeriodLeavesTheBellAsItWas(bool isPoll)
    {
        var session = await CreateAsync(isPoll ? null : Friday);
        await (isPoll ? OpenPollAsync(session) : ScheduleAsync(session, NextFriday));
        await OpenBellAsync(_tom);
        Pass(Quiet);
        var (mira, tom) = (await BellAsync(_mira), await BellAsync(_tom));

        await DeleteAsync(session);
        Pass(Quiet - Moment);
        await RestoreAsync(session);

        Assert.Equivalent(mira, await BellAsync(_mira), strict: true);
        Assert.Equivalent(tom, await BellAsync(_tom), strict: true);
    }

    [Fact]
    public async Task OpeningOrEmptyingTheBellDoesNotTouchWhatItDoesNotShow()
    {
        var session = await CreateAsync(Friday);
        Pass(Quiet);
        var before = await BellAsync(_mira);
        await DeleteAsync(session);

        await OpenBellAsync(_mira);
        var deleted = await EmptyBellAsync(_mira);
        Assert.Single(deleted);
        await AssertBellAsync(_mira, unread: 0);

        await RestoreAsync(session);
        Assert.Equivalent(before, await BellAsync(_mira), strict: true);
    }

    [Fact]
    public async Task ACancellationFromBeforeTheDeletionSurvivesItsUndo()
    {
        var session = await CreateAsync(Friday);
        Pass(Quiet);
        await ClearDateAsync(session);
        Pass(Moment);
        await DeleteAsync(session);
        await AssertBellAsync(_mira, unread: 1, (NotificationKind.SessionCancelled, Friday));

        Pass(Moment);
        await RestoreAsync(session);

        await AssertBellAsync(
            _mira, unread: 2, (NotificationKind.SessionCancelled, Friday), (NotificationKind.SessionCreated, Friday));
    }

    [Fact]
    public async Task ALateUndoTellsThatTheSessionTakesPlaceAgain()
    {
        var session = await CreateAsync(Friday);
        Pass(Quiet);
        await DeleteAsync(session);
        Pass(Quiet);
        await RestoreAsync(session);

        await AssertBellAsync(
            _mira,
            unread: 3,
            (NotificationKind.DateFixed, Friday),
            (NotificationKind.SessionCancelled, Friday),
            (NotificationKind.SessionCreated, Friday));

        Pass(Moment);
        await DeleteAsync(session);
        await AssertBellAsync(_mira, unread: 1, (NotificationKind.SessionCancelled, Friday));
    }

    [Fact]
    public async Task ADeletedCancellationBringsNoOlderOneBack()
    {
        var session = await CreateAsync(Friday);
        Pass(Quiet);
        await DeleteAsync(session);
        Pass(Quiet);
        await RestoreAsync(session);
        Pass(Moment);
        await DeleteAsync(session);

        await EmptyBellAsync(_mira);

        await AssertBellAsync(_mira, unread: 0);
    }

    [Fact]
    public async Task ADeletedPlayedSessionLeavesNothing()
    {
        var session = await CreateAsync(Friday);
        Pass(Quiet);
        _context.SignedIn = _host;
        await new MarkSessionPlayedCommandHandler(Editor, _context.Policy)
            .Handle(new MarkSessionPlayedCommand(session), Token);
        await DeleteAsync(session);

        await AssertBellAsync(_mira, unread: 0);
    }

    [Fact]
    public async Task ACancellationWithoutOlderNewsStays()
    {
        // Older news expires, and whoever scheduled the session never got any
        var session = await CreateAsync(Friday, _partner);
        await DeleteAsync(session);

        await AssertBellAsync(_partner, unread: 1, (NotificationKind.SessionCancelled, Friday));
        await AssertBellAsync(_mira, unread: 0);
    }

    [Fact]
    public async Task ASessionThatIsPurgedAfterItsDeletionDoesNotReturnToTheCounts()
    {
        var session = await CreateAsync(Friday);
        Pass(Quiet);
        await DeleteAsync(session);
        _context.Sessions.Purge(session);

        await AssertBellAsync(_mira, unread: 0);
    }

    [Fact]
    public async Task CountsLikeTheListWhenOtherSessionsHaveNews()
    {
        var deleted = await CreateAsync(Friday);
        Pass(Quiet);
        await CreateAsync(NextFriday);
        Pass(Moment);
        await DeleteAsync(deleted);

        await AssertBellAsync(
            _mira, unread: 2, (NotificationKind.SessionCancelled, Friday), (NotificationKind.SessionCreated, NextFriday));
        _context.SignedIn = _mira;
        var first = await _context.NotificationResponses.GetCenterAsync(1, Token);
        Assert.Equal((1, 2, 2), (first.Notifications.Count, first.TotalCount, first.UnreadCount));
    }

    private SessionEditor Editor => _context.SessionEditor(_context.Sessions);

    private void Pass(Duration time) => _context.Clock.Advance(time);

    private async Task AssertBellAsync(UserId reader, int unread, params (NotificationKind, LocalDateTime?)[] expected)
    {
        var bell = await BellAsync(reader);

        Assert.Equal(expected, bell.Notifications.Select(notification => (notification.Kind, notification.Date)));
        Assert.Equal((expected.Length, unread), (bell.TotalCount, bell.UnreadCount));
    }

    private Task<NotificationCenterResponse> BellAsync(UserId reader)
    {
        _context.SignedIn = reader;

        return _context.NotificationResponses.GetCenterAsync(30, Token);
    }

    private async Task OpenBellAsync(UserId reader)
    {
        _context.SignedIn = reader;
        await new MarkNotificationsReadCommandHandler(
                _context.Notifications, _context.RetractedNotifications, _context.NotificationResponses, _context.CurrentUser,
                _context.Clock)
            .Handle(new MarkNotificationsReadCommand(null), Token);
    }

    private async Task<IReadOnlyList<NotificationId>> EmptyBellAsync(UserId reader)
    {
        _context.SignedIn = reader;

        return await new DeleteNotificationsCommandHandler(
                _context.Notifications, _context.RetractedNotifications, _context.CurrentUser, _context.Clock)
            .Handle(new DeleteNotificationsCommand(null), Token);
    }

    private async Task<SessionId> CreateAsync(LocalDateTime? date, UserId? creator = null)
    {
        _context.SignedIn = creator ?? _host;

        return SessionId.From((await new CreateSessionCommandHandler(
                _context.Campaigns, _context.Sessions, _context.Articles, _context.Worlds, _context.SessionResponses,
                _context.SessionNotifier, _context.Policy, _context.Clock)
            .Handle(new CreateSessionCommand(_campaign.Id, "Session 1", date), Token)).Id);
    }

    private async Task ScheduleAsync(SessionId session, LocalDateTime date)
    {
        _context.SignedIn = _host;
        await new ScheduleSessionCommandHandler(Editor, _context.Policy)
            .Handle(new ScheduleSessionCommand(session, date), Token);
    }

    private async Task ClearDateAsync(SessionId session)
    {
        _context.SignedIn = _host;
        await new ClearSessionDateCommandHandler(Editor, _context.Policy)
            .Handle(new ClearSessionDateCommand(session), Token);
    }

    private async Task OpenPollAsync(SessionId session)
    {
        _context.SignedIn = _host;
        await new OpenDatePollCommandHandler(Editor, _context.Policy)
            .Handle(new OpenDatePollCommand(session, [Friday]), Token);
    }

    private async Task DeleteAsync(SessionId session)
    {
        _context.SignedIn = _host;
        await new DeleteSessionCommandHandler(
                _context.Sessions, new SessionAccess(_context.Campaigns), _context.SessionNotifier, _context.Policy, _context.Clock)
            .Handle(new DeleteSessionCommand(session), Token);
    }

    private async Task RestoreAsync(SessionId session)
    {
        _context.SignedIn = _host;
        await new RestoreSessionCommandHandler(
                _context.Sessions, new SessionAccess(_context.Campaigns), _context.SessionResponses, _context.SessionNotifier,
                _context.Policy, _context.Clock)
            .Handle(new RestoreSessionCommand(session), Token);
    }
}
