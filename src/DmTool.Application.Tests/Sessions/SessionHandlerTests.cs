using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns.Queries.ListGuestCampaignsOfWorld;
using DmTool.Application.Exceptions;
using DmTool.Application.Notifications.Commands.MarkNotificationsRead;
using DmTool.Application.Notifications.Queries.GetNotificationCenter;
using DmTool.Application.Notifications.Queries.ListMyNotifications;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Commands.ChangeSessionGuestWorld;
using DmTool.Application.Sessions.Commands.ChangeSessionPrepTasks;
using DmTool.Application.Sessions.Commands.ChangeSessionScenes;
using DmTool.Application.Sessions.Commands.CreateSession;
using DmTool.Application.Sessions.Commands.DeleteSession;
using DmTool.Application.Sessions.Commands.FixSessionDate;
using DmTool.Application.Sessions.Commands.MarkSessionPlayed;
using DmTool.Application.Sessions.Commands.OpenDatePoll;
using DmTool.Application.Sessions.Commands.ProposeDate;
using DmTool.Application.Sessions.Commands.RenameSession;
using DmTool.Application.Sessions.Commands.ReopenDatePoll;
using DmTool.Application.Sessions.Commands.RestoreSession;
using DmTool.Application.Sessions.Commands.ScheduleSession;
using DmTool.Application.Sessions.Commands.VoteOnDate;
using DmTool.Application.Sessions.Queries.GetSession;
using DmTool.Application.Sessions.Queries.ListFreeSessionDates;
using DmTool.Application.Sessions.Queries.ListMySessions;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Sessions;

public sealed class SessionHandlerTests
{
    private static readonly LocalDateTime Friday = new(2026, 12, 4, 19, 0);
    private static readonly LocalDateTime NextFriday = new(2026, 12, 11, 19, 0);

    private readonly HandlerContext _context = new();
    private readonly InMemorySessionRepository _sessions = new();
    private readonly InMemoryNotificationRepository _notifications;
    private readonly UserId _host;
    private readonly UserId _mira;
    private readonly UserId _tom;
    private readonly World _home;
    private readonly Campaign _campaign;
    private readonly SessionAccess _access;
    private readonly SessionResponses _responses;
    private readonly SessionNotifier _notifier;
    private readonly SessionEditor _editor;

    public SessionHandlerTests()
    {
        _host = _context.SignedIn;
        _mira = _context.Has(new UserFaker().Generate()).Id;
        _tom = _context.Has(new UserFaker().Generate()).Id;
        _home = _context.Has(WorldFactory.Own(_host));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_home, _host),
            CampaignMembers.StartedBy(_host).With(_mira, CampaignRole.Player).With(_tom, CampaignRole.Player)));
        _access = new SessionAccess(_context.Campaigns);
        _responses = new SessionResponses(
            _context.Users,
            _context.Articles,
            _context.Worlds,
            _context.OpponentNames,
            _context.Readers,
            _context.CurrentUser,
            _context.Policy);
        _notifications = _context.Notifications;
        _notifier = _context.SessionNotifier;
        _editor = new SessionEditor(_sessions, _access, _responses, _notifier, new PlayedScenes(_context.Articles, _sessions), _context.CurrentUser, _context.Clock);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task APlayerNeverGetsThePlan()
    {
        var session = Seed();
        session.ChangePrepTasks([new PrepTask(PrepTaskId.New(), "Hide the traitor", false)], WorldFactory.CreatedAt);
        _sessions.Seed(session);

        Assert.NotNull((await GetAsync(session.Id)).Plan);
        _context.SignedIn = _mira;

        var seen = await GetAsync(session.Id);
        Assert.Null(seen.Plan);
        Assert.Equal((false, true), (seen.ViewerCanEdit, seen.ViewerCanVote));
        Assert.All(
            await new ListMySessionsQueryHandler(
                _context.Campaigns, _sessions, _responses, _context.CurrentUser, _context.Policy)
                .Handle(new ListMySessionsQuery(), Token),
            found => Assert.Null(found.Plan));
    }

    [Fact]
    public async Task OnlyGameMastersEditAndOnlyPlayersVote()
    {
        var session = SeedPoll();
        var vote = new VoteOnDateCommand(session.Id, session.Proposals[0].Id, DateVote.Yes);

        await Assert.ThrowsAsync<AccessDeniedException>(async () => await VoteAsync(vote));

        _context.SignedIn = _mira;
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await FixAsync(session));
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await CreateAsync(null));
        await Assert.ThrowsAsync<AccessDeniedException>(async () =>
            await new DeleteSessionCommandHandler(_sessions, _access, _notifier, _context.Policy, _context.Clock)
                .Handle(new DeleteSessionCommand(session.Id), Token));

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await VoteAsync(vote));
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await GetAsync(session.Id));
    }

    [Fact]
    public async Task VotesOfFormerPlayersAreLeftOut()
    {
        var session = SeedPoll();
        session.Vote(session.Proposals[0].Id, _mira, DateVote.Yes, WorldFactory.CreatedAt);
        session.Vote(session.Proposals[0].Id, UserId.New(), DateVote.No, WorldFactory.CreatedAt);
        _sessions.Seed(session);

        var found = await GetAsync(session.Id);

        Assert.Equal(_mira.Value, Assert.Single(found.Proposals[0].Votes).UserId);
        Assert.Equal(2, found.Voters.Count);
    }

    [Fact]
    public async Task OpeningAPollTellsThePlayers()
    {
        var session = Seed();

        await new OpenDatePollCommandHandler(_editor, _context.Policy)
            .Handle(new OpenDatePollCommand(session.Id, [Friday]), Token);

        AssertNotified(NotificationKind.PollOpened, null, _mira, _tom);
    }

    [Fact]
    public async Task UndoingACancelledPollTellsNobodyAgain()
    {
        var session = SeedPoll();
        session.CancelPoll(WorldFactory.CreatedAt);
        _sessions.Seed(session);

        await ReopenPollAsync(session);

        Assert.Empty(_notifications.All);
    }

    [Fact]
    public async Task ReopeningAPollLongAfterItWasCancelledTellsThePlayers()
    {
        var session = SeedPoll();
        session.CancelPoll(WorldFactory.CreatedAt);
        _sessions.Seed(session);
        _context.Clock.Advance(MembershipLimits.UndoWindow + Duration.FromSeconds(1));

        await ReopenPollAsync(session);

        AssertNotified(NotificationKind.PollOpened, null, _mira, _tom);
    }

    [Fact]
    public async Task ReopeningAPollAfterItsFixedDateWasRemovedTellsThePlayers()
    {
        var session = SeedPoll();
        session.FixDate(session.Proposals[0].Id, WorldFactory.CreatedAt);
        session.ClearDate(WorldFactory.CreatedAt);
        _sessions.Seed(session);

        await ReopenPollAsync(session);

        AssertNotified(NotificationKind.PollOpened, null, _mira, _tom);
    }

    [Fact]
    public async Task AProposalOfAPlayerTellsTheGameMaster()
    {
        var session = SeedPoll();
        _context.SignedIn = _mira;

        await new ProposeDateCommandHandler(_editor, _context.Policy)
            .Handle(new ProposeDateCommand(session.Id, NextFriday), Token);

        AssertNotified(NotificationKind.DateProposed, NextFriday, _host);
    }

    [Fact]
    public async Task AFixedDateTellsEverybodyElseOnce()
    {
        var session = SeedPoll();

        await FixAsync(session);
        await new ScheduleSessionCommandHandler(_editor, _context.Policy)
            .Handle(new ScheduleSessionCommand(session.Id, Friday), Token);

        AssertNotified(NotificationKind.DateFixed, Friday, _mira, _tom);
    }

    [Fact]
    public async Task ASessionCreatedWithADateTellsThePlayers()
    {
        await CreateAsync(null);
        Assert.Empty(_notifications.All);

        var created = await CreateAsync(Friday);

        Assert.Equal(SessionStatus.Scheduled, created.Status);
        AssertNotified(NotificationKind.SessionCreated, Friday, _mira, _tom);
    }

    [Fact]
    public async Task AFailingNotificationDoesNotFailTheCommand()
    {
        _notifications.IsBroken = true;
        var session = SeedPoll();

        Assert.Equal(SessionStatus.Scheduled, (await FixAsync(session)).Status);
        Assert.Equivalent(new[] { _mira, _tom }, _context.SessionMails.Recipients, strict: true);
        Assert.Single(_context.NotifierLog.Exceptions);
    }

    [Fact]
    public async Task AFailingMailQueueDoesNotFailTheCommand()
    {
        _context.SessionMails.IsBroken = true;
        var session = SeedPoll();

        Assert.Equal(SessionStatus.Scheduled, (await FixAsync(session)).Status);
        AssertNotified(NotificationKind.DateFixed, Friday, _mira, _tom);
        Assert.Single(_context.NotifierLog.Exceptions);
    }

    [Fact]
    public async Task ADeletedSessionIsCancelledAndTakesPlaceAgainOnceItIsRestored()
    {
        var session = _sessions.Seed(Session.Create(_campaign.Id, "Session 1", Friday, WorldFactory.CreatedAt));

        await DeleteAsync(session);
        AssertNotified(NotificationKind.SessionCancelled, Friday, _mira, _tom);

        var restore = new RestoreSessionCommandHandler(
            _sessions, _access, _responses, _notifier, _context.Policy, _context.Clock);
        await restore.Handle(new RestoreSessionCommand(session.Id), Token);
        await restore.Handle(new RestoreSessionCommand(session.Id), Token);

        Assert.Equal(4, _notifications.All.Count);
        Assert.All(_notifications.All.Skip(2), notification =>
            Assert.Equal((NotificationKind.DateFixed, Friday), (notification.Kind, notification.Date)));
    }

    [Fact]
    public async Task AMovedSessionTellsEverybodyElse()
    {
        var session = _sessions.Seed(Session.Create(_campaign.Id, "Session 1", Friday, WorldFactory.CreatedAt));

        await new ScheduleSessionCommandHandler(_editor, _context.Policy)
            .Handle(new ScheduleSessionCommand(session.Id, NextFriday), Token);

        AssertNotified(NotificationKind.SessionMoved, NextFriday, _mira, _tom);
    }

    [Fact]
    public async Task APollAlsoTellsTheOtherGameMasters()
    {
        var partner = UserId.New();
        _context.Has(CampaignFactory.With(_campaign, _campaign.Members.With(partner, CampaignRole.GameMaster)));
        var session = Seed();

        await new OpenDatePollCommandHandler(_editor, _context.Policy)
            .Handle(new OpenDatePollCommand(session.Id, [Friday]), Token);

        AssertNotified(NotificationKind.PollOpened, null, _mira, _tom, partner);
    }

    [Fact]
    public async Task ARenameTellsNobody()
    {
        var session = _sessions.Seed(Session.Create(_campaign.Id, "Session 1", Friday, WorldFactory.CreatedAt));

        await new RenameSessionCommandHandler(_editor, _context.Policy)
            .Handle(new RenameSessionCommand(session.Id, "The heist"), Token);

        Assert.Empty(_notifications.All);
        Assert.Empty(_context.SessionMails.Recipients);
    }

    [Fact]
    public async Task AVoteIsRepeatedAfterAConflict()
    {
        var session = SeedPoll();
        _context.SignedIn = _mira;
        var vote = new VoteOnDateCommand(session.Id, session.Proposals[0].Id, DateVote.Maybe);
        _sessions.ConflictsAhead = SessionEditor.MaxRetries;

        await VoteAsync(vote);

        Assert.Equal(DateVote.Maybe, _sessions.Stored(session.Id).Proposals[0].Votes[_mira]);
        _sessions.ConflictsAhead = SessionEditor.MaxRetries + 1;
        await Assert.ThrowsAsync<Abstractions.Persistence.ConcurrentChangeException>(async () => await VoteAsync(vote));
    }

    [Fact]
    public async Task FixingADateKeepsAVoteThatLandedInBetween()
    {
        var session = SeedPoll();
        var proposal = session.Proposals[0].Id;
        _sessions.CompetingChange = stored => stored.Vote(proposal, _mira, DateVote.Yes, WorldFactory.CreatedAt);

        await FixAsync(session);

        var saved = _sessions.Stored(session.Id);
        Assert.Equal((SessionStatus.Scheduled, Friday), (saved.Status, saved.Date!.Value));
        Assert.Equal(DateVote.Yes, saved.Proposals[0].Votes[_mira]);
        AssertNotified(NotificationKind.DateFixed, Friday, _mira, _tom);
    }

    [Fact]
    public async Task ARenameAndAPlayedSessionDoNotCollide()
    {
        var session = _sessions.Seed(Session.Create(_campaign.Id, "Session 1", Friday, WorldFactory.CreatedAt));
        _sessions.CompetingChange = stored => stored.Rename("The heist", WorldFactory.CreatedAt);

        await new MarkSessionPlayedCommandHandler(_editor, _context.Policy)
            .Handle(new MarkSessionPlayedCommand(session.Id), Token);

        var saved = _sessions.Stored(session.Id);
        Assert.Equal(("The heist", SessionStatus.Played), (saved.Title, saved.Status));
    }

    [Fact]
    public async Task TwoDifferentDecisionsAboutTheSamePartAreRefused()
    {
        var session = Seed();
        var scene = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Tavern", ArticleCategory.Scene));
        _sessions.CompetingChange = stored => stored.Schedule(Friday, WorldFactory.CreatedAt);
        await Assert.ThrowsAsync<Abstractions.Persistence.ConcurrentChangeException>(async () =>
            await new ScheduleSessionCommandHandler(_editor, _context.Policy)
                .Handle(new ScheduleSessionCommand(session.Id, NextFriday), Token));

        _sessions.CompetingChange = stored => stored.Rename("First", WorldFactory.CreatedAt);
        await Assert.ThrowsAsync<Abstractions.Persistence.ConcurrentChangeException>(async () =>
            await new RenameSessionCommandHandler(_editor, _context.Policy)
                .Handle(new RenameSessionCommand(session.Id, "Second"), Token));

        _sessions.CompetingChange = stored => stored.ChangeScenes(null, [ArticleId.New()], WorldFactory.CreatedAt);
        await Assert.ThrowsAsync<Abstractions.Persistence.ConcurrentChangeException>(
            () => ChangeScenesAsync(session.Id, scene.Id));

        var saved = _sessions.Stored(session.Id);
        Assert.Equal((Friday, "First"), (saved.Date!.Value, saved.Title));
        Assert.Empty(_notifications.All);
    }

    [Fact]
    public async Task ScenesAndPrepTasksAreSavedNextToEachOther()
    {
        var session = Seed();
        var scene = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Tavern", ArticleCategory.Scene));
        var task = new PrepTask(PrepTaskId.New(), "Print maps", false);
        _sessions.CompetingChange = stored => stored.ChangePrepTasks([task], WorldFactory.CreatedAt);

        await ChangeScenesAsync(session.Id, scene.Id);

        var plan = _sessions.Stored(session.Id).Plan.Value;
        Assert.Equal(scene.Id, plan.StartSceneId);
        Assert.Equal([task], plan.PrepTasks);
    }

    [Fact]
    public async Task TakesOnlyLiveScenesOfTheCampaign()
    {
        var session = Seed();
        var tavern = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Tavern", ArticleCategory.Scene));
        var crypt = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Crypt", ArticleCategory.Scene));
        var plot = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign));
        var foreign = _context.Articles.Seed(
            ArticleFactory.InCampaign(CampaignFactory.Start(_home, _host), "Elsewhere", ArticleCategory.Scene));

        var changed = await ChangeScenesAsync(session.Id, tavern.Id, crypt.Id, tavern.Id);

        Assert.Equal("Tavern", changed.Plan!.StartScene!.Name);
        Assert.Equal(["Crypt", "Tavern"], changed.Plan.ExpectedScenes.Select(scene => scene.Name));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => ChangeScenesAsync(session.Id, plot.Id));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => ChangeScenesAsync(session.Id, foreign.Id));

        tavern.Delete(WorldFactory.CreatedAt);
        var later = (await GetAsync(session.Id)).Plan!;
        Assert.Null(later.StartScene);
        Assert.Equal(["Crypt"], later.ExpectedScenes.Select(scene => scene.Name));
    }

    [Fact]
    public async Task PrepTasksKeepTheirIds()
    {
        var session = Seed();
        var handler = new ChangeSessionPrepTasksCommandHandler(_editor, _context.Policy);
        var created = await handler.Handle(
            new ChangeSessionPrepTasksCommand(session.Id, [new PrepTaskData(null, "Print maps", false)]), Token);
        var id = created.Plan!.PrepTasks[0].Id;

        var changed = await handler.Handle(
            new ChangeSessionPrepTasksCommand(session.Id, [new PrepTaskData(PrepTaskId.From(id), "Print maps", true)]), Token);

        Assert.Equal(new PrepTaskResponse(id, "Print maps", true), Assert.Single(changed.Plan!.PrepTasks));
    }

    [Fact]
    public async Task ANewSessionIsStoredWithItsPlan()
    {
        var arrival = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Arrival", ArticleCategory.Scene));
        var harbour = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Harbour", ArticleCategory.Scene));
        var guest = _context.Has(WorldFactory.Own(_host, "Nerath"));

        var plan = (await CreatePlannedAsync(new CreateSessionCommand(
            _campaign.Id, "Session 1", Friday, arrival.Id, [harbour.Id], [new PrepTaskData(null, "Print maps", false)], guest.Id))).Plan!;

        Assert.Equal("Arrival", plan.StartScene!.Name);
        Assert.Equal(["Harbour"], plan.ExpectedScenes.Select(scene => scene.Name));
        Assert.Equal("Print maps", Assert.Single(plan.PrepTasks).Text);
        Assert.Equal("Nerath", plan.GuestWorld!.Name);
    }

    [Fact]
    public async Task ANewSessionWithAnUnusablePlanIsNotStored()
    {
        var note = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Fort", ArticleCategory.Settlement));
        var hidden = _context.Has(WorldFactory.Own(UserId.New(), "Hidden"));

        await Assert.ThrowsAnyAsync<Exception>(async () =>
            await CreatePlannedAsync(new CreateSessionCommand(_campaign.Id, "Session 1", null, note.Id)));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(async () =>
            await CreatePlannedAsync(new CreateSessionCommand(_campaign.Id, "Session 1", null, GuestWorldId: hidden.Id)));

        Assert.Empty(_sessions.All);
        Assert.Empty(_notifications.All);
    }

    [Fact]
    public async Task AGuestWorldIsAnotherVisibleWorld()
    {
        var session = Seed();
        var hidden = _context.Has(WorldFactory.Own(UserId.New(), "Hidden"));
        var guest = _context.Has(WorldFactory.Own(_host, "Nerath"));

        await Assert.ThrowsAsync<InvalidInputException>(() => ChangeGuestAsync(session.Id, _home.Id));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => ChangeGuestAsync(session.Id, hidden.Id));
        Assert.Equal("Nerath", (await ChangeGuestAsync(session.Id, guest.Id)).Plan!.GuestWorld!.Name);
        Assert.Single(await GuestCampaignsAsync(guest.Id));

        guest.Delete(0, WorldFactory.CreatedAt);
        Assert.Null((await GetAsync(session.Id)).Plan!.GuestWorld);
    }

    [Fact]
    public async Task APlayerDoesNotLearnTheGuestWorldFromTheWorld()
    {
        var guest = _context.Has(WorldFactory.Own(_mira, "Nerath"));
        var session = Seed();
        session.ChangeGuestWorld(guest.Id, WorldFactory.CreatedAt);
        _sessions.Seed(session);
        _context.SignedIn = _mira;

        Assert.Empty(await GuestCampaignsAsync(guest.Id));
    }

    [Fact]
    public async Task FreeDatesSkipTheWeekOfASession()
    {
        _campaign.ChangeRhythm(
            Rhythm.Create(RhythmKind.Weekly, [new RhythmSlot(IsoDayOfWeek.Friday, new LocalTime(19, 0), [])]),
            WorldFactory.CreatedAt);
        _sessions.Seed(Session.Create(_campaign.Id, "Booked", Friday.PlusHours(1), WorldFactory.CreatedAt));
        var handler = new ListFreeSessionDatesQueryHandler(_context.Campaigns, _sessions, _context.Policy);

        var dates = await handler.Handle(
            new ListFreeSessionDatesQuery(_campaign.Id, Friday.PlusDays(-2), 2), Token);

        Assert.Equal([NextFriday, NextFriday.PlusDays(7)], dates);
        await Assert.ThrowsAsync<InvalidInputException>(async () =>
            await handler.Handle(new ListFreeSessionDatesQuery(_campaign.Id, Friday, 21), Token));
    }

    [Fact]
    public async Task FreeDatesOfAMonthlyGameSkipMonthsWithAPlayedOrScheduledSession()
    {
        var two = new LocalTime(14, 0);
        _campaign.ChangeRhythm(
            Rhythm.Create(RhythmKind.Monthly, [new RhythmSlot(IsoDayOfWeek.Sunday, two, [MonthWeek.First])]),
            WorldFactory.CreatedAt);
        LocalDate[] days =
        [
            new(2026, 12, 20), new(2027, 1, 10), new(2027, 2, 6), new(2027, 3, 7),
            new(2027, 4, 11), new(2027, 5, 14), new(2027, 6, 6),
        ];

        foreach (var day in days)
        {
            var session = Session.Create(_campaign.Id, "Booked", day + two, WorldFactory.CreatedAt);

            if (day.Year == 2026)
            {
                session.MarkPlayed(WorldFactory.CreatedAt);
            }

            _sessions.Seed(session);
        }

        var dates = await FreeDatesAsync(new LocalDateTime(2026, 12, 21, 0, 0), 4);

        Assert.Equal(
            [
                new LocalDate(2027, 7, 4) + two, new LocalDate(2027, 8, 1) + two,
                new LocalDate(2027, 9, 5) + two, new LocalDate(2027, 10, 3) + two,
            ],
            dates);
    }

    [Fact]
    public async Task FreeDatesSkipEveryProposalOfAnOpenPoll()
    {
        _campaign.ChangeRhythm(
            Rhythm.Create(RhythmKind.Weekly, [new RhythmSlot(IsoDayOfWeek.Friday, new LocalTime(19, 0), [])]),
            WorldFactory.CreatedAt);
        var poll = Seed();
        poll.OpenPoll([Friday.PlusDays(1), NextFriday, Friday.PlusDays(14)], WorldFactory.CreatedAt);
        poll.RemoveProposal(poll.Proposals[2].Id, WorldFactory.CreatedAt);
        _sessions.Seed(poll);
        var cancelled = Seed();
        cancelled.OpenPoll([Friday.PlusDays(21)], WorldFactory.CreatedAt);
        cancelled.CancelPoll(WorldFactory.CreatedAt);
        _sessions.Seed(cancelled);
        Seed();

        var dates = await FreeDatesAsync(Friday.PlusDays(-2), 2);

        Assert.Equal([Friday.PlusDays(14), Friday.PlusDays(21)], dates);
    }

    [Fact]
    public async Task EverybodyReadsOnlyTheirOwnNotifications()
    {
        var session = SeedPoll();
        await FixAsync(session);
        _context.SignedIn = _mira;
        var responses = new Application.Notifications.NotificationResponses(
            _notifications, _context.Campaigns, _sessions, _context.Characters, _context.CharacterSecrets, _context.Users,
            _context.CurrentUser, _context.Policy);
        var list = new ListMyNotificationsQueryHandler(responses);
        var mark = new MarkNotificationsReadCommandHandler(
            _notifications, responses, _context.CurrentUser, _context.Clock);
        var foreign = _notifications.All.Single(notification => notification.RecipientId == _tom);

        var mine = Assert.Single(await list.Handle(new ListMyNotificationsQuery(), Token));
        Assert.Equal((session.Title, (Instant?)null), (mine.Session!.Name, mine.ReadAt));

        Assert.Null(Assert.Single(await mark.Handle(new MarkNotificationsReadCommand([foreign.Id]), Token)).ReadAt);
        Assert.NotNull(Assert.Single(await mark.Handle(new MarkNotificationsReadCommand(null), Token)).ReadAt);
        Assert.Null(_notifications.All.Single(notification => notification.RecipientId == _tom).ReadAt);

        var stored = _sessions.Stored(session.Id);
        stored.Delete(WorldFactory.CreatedAt);
        Assert.Empty(await list.Handle(new ListMyNotificationsQuery(), Token));
    }

    [Fact]
    public async Task TheCenterKeepsWhatOlderClientsCannotShow()
    {
        var session = _sessions.Seed(Session.Create(_campaign.Id, "Session 1", Friday, WorldFactory.CreatedAt));
        await new ScheduleSessionCommandHandler(_editor, _context.Policy)
            .Handle(new ScheduleSessionCommand(session.Id, NextFriday), Token);
        _context.Clock.Advance(Duration.FromMinutes(1));
        await DeleteAsync(session);
        _context.SignedIn = _mira;
        var responses = new Application.Notifications.NotificationResponses(
            _notifications, _context.Campaigns, _sessions, _context.Characters, _context.CharacterSecrets, _context.Users,
            _context.CurrentUser, _context.Policy);
        var center = new GetNotificationCenterQueryHandler(responses);

        var all = await center.Handle(new GetNotificationCenterQuery(30), Token);
        Assert.Equal(
            [NotificationKind.SessionCancelled, NotificationKind.SessionMoved],
            all.Notifications.Select(notification => notification.Kind));
        Assert.All(all.Notifications, notification => Assert.True(notification.Session!.IsDeleted));
        var newest = await center.Handle(new GetNotificationCenterQuery(0), Token);
        Assert.Equal((1, 2, 2), (newest.Notifications.Count, newest.TotalCount, newest.UnreadCount));

        var stored = _sessions.Stored(session.Id);
        stored.Restore(WorldFactory.CreatedAt);
        Assert.Equal(
            NotificationKind.SessionMoved,
            Assert.Single(await new ListMyNotificationsQueryHandler(responses).Handle(new ListMyNotificationsQuery(), Token)).Kind);

        _context.SignedIn = UserId.New();
        Assert.Equal(0, (await center.Handle(new GetNotificationCenterQuery(30), Token)).TotalCount);
    }

    private async Task DeleteAsync(Session session) =>
        await new DeleteSessionCommandHandler(_sessions, _access, _notifier, _context.Policy, _context.Clock)
            .Handle(new DeleteSessionCommand(session.Id), Token);

    private void AssertNotified(NotificationKind kind, LocalDateTime? date, params UserId[] recipients)
    {
        Assert.All(_notifications.All, notification =>
            Assert.Equal((kind, date), (notification.Kind, notification.Date)));
        Assert.Equivalent(recipients, _notifications.All.Select(notification => notification.RecipientId), strict: true);
    }

    private ValueTask<IReadOnlyList<LocalDateTime>> FreeDatesAsync(LocalDateTime after, int count) =>
        new ListFreeSessionDatesQueryHandler(_context.Campaigns, _sessions, _context.Policy)
            .Handle(new ListFreeSessionDatesQuery(_campaign.Id, after, count), Token);

    private Session Seed() =>
        _sessions.Seed(Session.Create(_campaign.Id, "Session 1", null, WorldFactory.CreatedAt));

    private Session SeedPoll()
    {
        var session = Seed();
        session.OpenPoll([Friday], WorldFactory.CreatedAt);
        return _sessions.Seed(session);
    }

    private ValueTask<SessionResponse> GetAsync(SessionId id) =>
        new GetSessionQueryHandler(_sessions, _access, _responses, _context.Policy).Handle(new GetSessionQuery(id), Token);

    private ValueTask<SessionResponse> VoteAsync(VoteOnDateCommand command) =>
        new VoteOnDateCommandHandler(_editor, _context.Policy).Handle(command, Token);

    private ValueTask<SessionResponse> FixAsync(Session session) =>
        new FixSessionDateCommandHandler(_editor, _context.Policy)
            .Handle(new FixSessionDateCommand(session.Id, session.Proposals[0].Id), Token);

    private ValueTask<SessionResponse> ReopenPollAsync(Session session) =>
        new ReopenDatePollCommandHandler(_editor, _context.Policy)
            .Handle(new ReopenDatePollCommand(session.Id), Token);

    private ValueTask<SessionResponse> CreateAsync(LocalDateTime? date) =>
        CreatePlannedAsync(new CreateSessionCommand(_campaign.Id, "Session 1", date));

    private ValueTask<SessionResponse> CreatePlannedAsync(CreateSessionCommand command) =>
        new CreateSessionCommandHandler(
            _context.Campaigns, _sessions, _context.Articles, _context.Worlds, _responses, _notifier, _context.Policy, _context.Clock)
            .Handle(command, Token);

    private async Task<SessionResponse> ChangeScenesAsync(SessionId id, ArticleId start, params ArticleId[] expected) =>
        await new ChangeSessionScenesCommandHandler(
            _editor, _context.Articles, _context.Policy)
            .Handle(new ChangeSessionScenesCommand(id, start, expected), Token);

    private async Task<SessionResponse> ChangeGuestAsync(SessionId id, WorldId world) =>
        await new ChangeSessionGuestWorldCommandHandler(
            _editor, _context.Worlds, _context.Policy)
            .Handle(new ChangeSessionGuestWorldCommand(id, world), Token);

    private ValueTask<IReadOnlyList<Application.Campaigns.CampaignResponse>> GuestCampaignsAsync(WorldId id)
    {
        _context.Worlds.FindByIdsAsync(Arg.Any<IReadOnlyCollection<WorldId>>(), Arg.Any<CancellationToken>())
            .Returns([_home]);
        var handler = new ListGuestCampaignsOfWorldQueryHandler(
            _context.Campaigns,
            _sessions,
            _context.Worlds,
            _context.Policy,
            _context.CampaignResponses);
        var found = handler.Handle(new ListGuestCampaignsOfWorldQuery(id), Token);
        return found;
    }
}
