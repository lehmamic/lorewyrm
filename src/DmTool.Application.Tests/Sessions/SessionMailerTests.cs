using System.Globalization;
using System.Text.RegularExpressions;
using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Commands.CancelDatePoll;
using DmTool.Application.Sessions.Commands.ClearSessionDate;
using DmTool.Application.Sessions.Commands.CreateSession;
using DmTool.Application.Sessions.Commands.DeleteSession;
using DmTool.Application.Sessions.Commands.FixSessionDate;
using DmTool.Application.Sessions.Commands.OpenDatePoll;
using DmTool.Application.Sessions.Commands.ProposeDate;
using DmTool.Application.Sessions.Commands.ReopenDatePoll;
using DmTool.Application.Sessions.Commands.RestoreSession;
using DmTool.Application.Sessions.Commands.ScheduleSession;
using DmTool.Application.Tests.Calendar;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Sessions;

public sealed partial class SessionMailerTests
{
    private const string SettingsLink = "https://lorewyrm.example/settings/notifications";

    private static readonly LocalDateTime Friday = new(2026, 12, 4, 19, 0);
    private static readonly LocalDateTime NextFriday = new(2026, 12, 11, 19, 0);

    private readonly HandlerContext _context = new();
    private readonly IUserPreferencesRepository _preferences = Substitute.For<IUserPreferencesRepository>();
    private readonly FixedSessionLinks _links = new();
    private readonly RecordingLogger<SessionMailer> _log = new();
    private readonly User _host;
    private readonly User _partner;
    private readonly User _mira;
    private readonly World _home;
    private readonly Campaign _campaign;

    public SessionMailerTests()
    {
        _host = _context.Has(new UserFaker().Generate());
        _partner = _context.Has(new UserFaker().Generate());
        _mira = _context.Has(new UserFaker().Generate());
        _context.SignedIn = _host.Id;
        _home = _context.Has(WorldFactory.Own(_host.Id));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_home, _host.Id),
            CampaignMembers.StartedBy(_host.Id)
                .With(_partner.Id, CampaignRole.GameMaster)
                .With(_mira.Id, CampaignRole.Player)));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task EverybodyElseGetsOneMailAboutANewSession()
    {
        var session = await CreateAsync(Friday);

        await SendAsync();
        Assert.Empty(_context.Mails);

        await WaitAndSendAsync();
        await WaitAndSendAsync();

        Assert.Equivalent(new[] { _partner.Email, _mira.Email }, _context.Mails.Select(mail => mail.To), strict: true);
        Assert.All(_context.Mails, mail =>
        {
            Assert.Equal("New session “Session 1”", mail.Subject);
            Assert.Contains("“The Sunken Crown” takes place on Friday, December 4, 2026 at 7:00 PM.", mail.Text, StringComparison.Ordinal);
            Assert.Contains($"https://lorewyrm.example/campaigns/c1/sessions/{session.Value}\n", mail.Text, StringComparison.Ordinal);
            Assert.Contains($"href=\"https://lorewyrm.example/campaigns/c1/sessions/{session.Value}\"", mail.Html, StringComparison.Ordinal);
        });
    }

    [Fact]
    public async Task SeveralChangesGiveOneMailAfterTheLastOne()
    {
        var session = await CreateAsync(Friday);
        _context.Clock.Advance(Duration.FromMinutes(4));
        await ScheduleAsync(session, NextFriday);

        _context.Clock.Advance(Duration.FromMinutes(4));
        await SendAsync();
        Assert.Empty(_context.Mails);

        await WaitAndSendAsync();

        var mail = MailTo(_mira);
        Assert.Equal("New session “Session 1”", mail.Subject);
        Assert.Contains("December 11, 2026", mail.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("December 4, 2026", mail.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ChangesThatTakeEachOtherBackGiveNoMail()
    {
        var created = await CreateAsync(Friday);
        await DeleteAsync(created);
        await WaitAndSendAsync();

        var session = await AnnouncedAsync(Friday);
        await ScheduleAsync(session, NextFriday);
        await ScheduleAsync(session, Friday);
        await WaitAndSendAsync();
        await DeleteAsync(session);
        await RestoreAsync(session);
        await WaitAndSendAsync();

        Assert.Empty(_context.Mails);
        Assert.Empty(_context.SessionMails.Recipients);
    }

    [Fact]
    public async Task EverybodyReadsOnlyWhatTheyDoNotKnowFromTheirOwnChange()
    {
        var session = await AnnouncedAsync(Friday);
        await ScheduleAsync(session, NextFriday);
        _context.SignedIn = _partner.Id;
        await ScheduleAsync(session, NextFriday.PlusDays(7));

        await WaitAndSendAsync();

        Assert.Equal(2, _context.Mails.Count);
        Assert.Contains("Former date: Friday, December 11, 2026", MailTo(_host).Text, StringComparison.Ordinal);
        Assert.Contains("Former date: Friday, December 4, 2026", MailTo(_mira).Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task APollThatIsCancelledAndReopenedInTheQuietPeriodIsStillAnnounced()
    {
        var session = await CreateAsync(null);
        await OpenPollAsync(session, Friday);
        _context.Clock.Advance(Duration.FromMinutes(4));
        await new CancelDatePollCommandHandler(Editor, _context.Policy).Handle(new CancelDatePollCommand(session), Token);
        _context.Clock.Advance(Duration.FromMinutes(2));
        await SendAsync();
        await new ReopenDatePollCommandHandler(Editor, _context.Policy).Handle(new ReopenDatePollCommand(session), Token);

        await WaitAndSendAsync();

        Assert.Equal("Date poll for “Session 1”", MailTo(_mira).Subject);
    }

    [Fact]
    public async Task AChangeWhileTheMailIsWrittenGivesASecondMail()
    {
        var session = await CreateAsync(Friday);
        _links.WhileWriting = () =>
        {
            _links.WhileWriting = () => Task.CompletedTask;
            return ScheduleAsync(session, NextFriday);
        };
        _context.Clock.Advance(SessionMailOptions.DefaultQuietPeriod);
        await Mailer.SendNextDueAsync(Token);
        Assert.Equal("New session “Session 1”", Assert.Single(_context.Mails).Subject);

        var first = _context.Mails[0].To;
        await WaitAndSendAsync();

        Assert.Equal(
            ["New session “Session 1”", "“Session 1” has been moved"],
            _context.Mails.Where(mail => mail.To == first).Select(mail => mail.Subject));
    }

    [Theory]
    [InlineData("en", "“Session 1” has been moved", "New date: Friday, December 11, 2026 at 7:00 PM. Former date: Friday, December 4, 2026 at 7:00 PM.", "Open session", "Choose which mails you get")]
    [InlineData("de-CH", "„Session 1“ wurde verschoben", "Neuer Termin: Freitag, 11. Dezember 2026, 19:00 Uhr. Bisheriger Termin: Freitag, 4. Dezember 2026, 19:00 Uhr.", "Session öffnen", "Einstellen, welche Mails du bekommst")]
    public async Task WritesInTheLanguageOfTheRecipient(string locale, string subject, string body, string button, string settings)
    {
        Prefers(_mira, locale);
        var session = await AnnouncedAsync(Friday);
        await ScheduleAsync(session, NextFriday);
        await WaitAndSendAsync();

        var mail = MailTo(_mira);
        Assert.Equal(subject, mail.Subject);
        Assert.Contains(body, mail.Text, StringComparison.Ordinal);
        Assert.Contains(button, mail.Text, StringComparison.Ordinal);
        Assert.Contains($"{settings}:\n{SettingsLink}", mail.Text, StringComparison.Ordinal);
        Assert.Contains($"href=\"{SettingsLink}\"", mail.Html, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("en", "Its date poll is closed.")]
    [InlineData("de", "Ihre Terminumfrage ist beendet.")]
    public async Task ADeletedPollIsCancelledAndLinksToTheSessions(string locale, string body)
    {
        Prefers(_mira, locale);
        var session = await CreateAsync(null);
        await OpenPollAsync(session, Friday);
        await WaitAndSendAsync();
        _context.Mails.Clear();

        await DeleteAsync(session);
        await WaitAndSendAsync();

        var mail = MailTo(_mira);
        Assert.Contains(body, mail.Text, StringComparison.Ordinal);
        Assert.Contains("https://lorewyrm.example/campaigns/c1/sessions\n", mail.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(session.Value.ToString(), mail.Html, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("en", "It no longer takes place on Friday, December 4, 2026 at 7:00 PM.")]
    [InlineData("de", "Der bisherige Termin entfällt: Freitag, 4. Dezember 2026, 19:00 Uhr.")]
    public async Task APollInsteadOfADateNamesTheFormerDate(string locale, string body)
    {
        Prefers(_mira, locale);
        var session = await AnnouncedAsync(Friday);
        await OpenPollAsync(session, NextFriday);
        await WaitAndSendAsync();

        Assert.Contains(body, MailTo(_mira).Text, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("en", "“Session 1” is cancelled", "no longer takes place on Friday, December 4, 2026 at 7:00 PM.")]
    [InlineData("de", "„Session 1“ ist abgesagt", "Abgesagter Termin: Freitag, 4. Dezember 2026, 19:00 Uhr.")]
    public async Task ARemovedDateIsACancelledSession(string locale, string subject, string body)
    {
        Prefers(_mira, locale);
        var session = await AnnouncedAsync(Friday);
        await new ClearSessionDateCommandHandler(Editor, _context.Policy).Handle(new ClearSessionDateCommand(session), Token);
        await WaitAndSendAsync();

        Assert.Equal(subject, MailTo(_mira).Subject);
        Assert.Contains(body, MailTo(_mira).Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AMutedKindGivesNoMailButANotification()
    {
        Prefers(_mira, "en", NotificationKind.SessionCreated);
        var session = await CreateAsync(Friday);
        await WaitAndSendAsync();

        Assert.Equal(_partner.Email, Assert.Single(_context.Mails).To);
        Assert.Contains(_context.Notifications.All, notification => notification.RecipientId == _mira.Id);
        Assert.Empty(_context.SessionMails.Recipients);

        await ScheduleAsync(session, NextFriday);
        await WaitAndSendAsync();
        Assert.Equal("“Session 1” has been moved", MailTo(_mira).Subject);
    }

    [Fact]
    public async Task WhoHasNoAddressOrHasLeftGetsNoMail()
    {
        var silent = _context.Has(new User(UserId.New(), "silent", "Silent", null, WorldFactory.CreatedAt, null));
        _context.Has(CampaignFactory.With(_campaign, _campaign.Members.With(silent.Id, CampaignRole.Player)));
        await CreateAsync(Friday);
        Assert.Equal(3, _context.SessionMails.Recipients.Count());
        _context.Has(CampaignFactory.With(
            _campaign, CampaignMembers.StartedBy(_host.Id).With(silent.Id, CampaignRole.Player)));

        await WaitAndSendAsync();

        Assert.Empty(_context.Mails);
        Assert.Empty(_context.SessionMails.Recipients);
        Assert.Empty(_log.Entries);
    }

    [Fact]
    public async Task APlayersProposalGivesNoMail()
    {
        var session = await CreateAsync(null);
        await OpenPollAsync(session, Friday);
        await WaitAndSendAsync();
        _context.Mails.Clear();

        _context.SignedIn = _mira.Id;
        await new ProposeDateCommandHandler(Editor, _context.Policy).Handle(new ProposeDateCommand(session, NextFriday), Token);
        await WaitAndSendAsync();

        Assert.Empty(_context.Mails);
    }

    [Fact]
    public async Task AFailingMailIsLoggedAndTriedAgainWhileTheOthersGoOut()
    {
        await CreateAsync(Friday);
        _preferences.FindAsync(_partner.Id, Arg.Any<CancellationToken>())
            .Returns<UserPreferences?>(_ => throw new InvalidOperationException("The store is down."));
        await WaitAndSendAsync();

        Assert.Equal(_mira.Email, Assert.Single(_context.Mails).To);
        Assert.Single(_log.Exceptions);

        Prefers(_partner, "en");
        _context.Clock.Advance(SessionMailer.Lease);
        await SendAsync();

        Assert.Equal([_mira.Email, _partner.Email], _context.Mails.Select(mail => mail.To));
    }

    [Fact]
    public async Task TheCalendarEntryIsAddedMovedCancelledAndAddedAgain()
    {
        var session = await CreateAsync(Friday);
        var created = await NextEntryAsync();
        await ScheduleAsync(session, NextFriday);
        var moved = await NextEntryAsync();
        await new ClearSessionDateCommandHandler(Editor, _context.Policy).Handle(new ClearSessionDateCommand(session), Token);
        var cancelled = await NextEntryAsync();
        await ScheduleAsync(session, Friday);
        var dated = await NextEntryAsync();
        await OpenPollAsync(session, NextFriday);
        var polled = await NextEntryAsync();
        await ScheduleFromPollAsync(session);
        var fixedDate = await NextEntryAsync();
        await DeleteAsync(session);
        var deleted = await NextEntryAsync();
        await RestoreAsync(session);
        var restored = await NextEntryAsync();

        CalendarEntry[] entries = [created, moved, cancelled, dated, polled, fixedDate, deleted, restored];
        Assert.Equal(
            [
                ("REQUEST", "CONFIRMED", "20261204T190000"),
                ("REQUEST", "CONFIRMED", "20261211T190000"),
                ("CANCEL", "CANCELLED", "20261211T190000"),
                ("REQUEST", "CONFIRMED", "20261204T190000"),
                ("CANCEL", "CANCELLED", "20261204T190000"),
                ("REQUEST", "CONFIRMED", "20261211T190000"),
                ("CANCEL", "CANCELLED", "20261211T190000"),
                ("REQUEST", "CONFIRMED", "20261211T190000"),
            ],
            entries.Select(entry => (entry["METHOD"], entry["STATUS"], entry["DTSTART"])));
        Assert.Equal($"{session.Value}@lorewyrm", Assert.Single(entries.Select(entry => entry["UID"]).Distinct()));
        long[] sequences = [.. entries.Select(entry => long.Parse(entry["SEQUENCE"], CultureInfo.InvariantCulture))];
        Assert.Equal(sequences.Distinct().Order(), sequences);
    }

    [Fact]
    public async Task TheCalendarEntryNamesSessionCampaignTimeAndLinkAndAsksForNoAnswer()
    {
        var session = await CreateAsync(Friday, "Heist; the vault, part 1");
        var entry = await NextEntryAsync();

        var link = $"https://lorewyrm.example/campaigns/c1/sessions/{session.Value}";
        Assert.Equal("Heist\\; the vault\\, part 1 (The Sunken Crown)", entry["SUMMARY"]);
        Assert.Equal($"The Sunken Crown\\n{link}", entry["DESCRIPTION"]);
        Assert.Equal(link, entry["URL"]);
        Assert.Equal(("20261204T190000", "20261204T230000"), (entry["DTSTART"], entry["DTEND"]));
        Assert.Equal("mailto:noreply@lorewyrm.example", entry["ORGANIZER;CN=\"Lorewyrm\""]);
        Assert.Equal($"mailto:{_mira.Email}", entry["ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;RSVP=FALSE"]);
    }

    [Fact]
    public async Task ADeletedPollRemovesTheEntryOfWhoGotNoMailAboutThePoll()
    {
        Prefers(_mira, "en", NotificationKind.PollOpened);
        var session = await AnnouncedAsync(Friday);
        _context.SignedIn = _partner.Id;
        await OpenPollAsync(session, NextFriday);
        await WaitAndSendAsync();
        Assert.Equal(_host.Email, Assert.Single(_context.Mails).To);

        _context.SignedIn = _host.Id;
        _context.Mails.Clear();
        await DeleteAsync(session);
        await WaitAndSendAsync();

        Assert.Equal(2, _context.Mails.Count);
        Assert.All(_context.Mails, mail =>
        {
            var entry = CalendarEntry.Parse(mail.Calendar!.Content);
            Assert.Equal(("CANCEL", "20261204T190000"), (entry["METHOD"], entry["DTSTART"]));
        });
    }

    [Fact]
    public async Task AMailWithoutADateHasNoCalendarEntry()
    {
        var session = await CreateAsync(null);
        await OpenPollAsync(session, Friday);
        await WaitAndSendAsync();
        await DeleteAsync(session);
        await WaitAndSendAsync();

        Assert.Equal(4, _context.Mails.Count);
        Assert.All(_context.Mails, mail => Assert.Null(mail.Calendar));
    }

    [Fact]
    public async Task TellsNothingOfThePreparation()
    {
        var session = Session.Create(_campaign.Id, "Session 1", null, WorldFactory.CreatedAt);
        session.ChangePrepTasks([new PrepTask(PrepTaskId.New(), "Hide the traitor", false)], WorldFactory.CreatedAt);
        session.ChangeNotes("The butler did it", WorldFactory.CreatedAt);
        _context.Sessions.Seed(session);

        await ScheduleAsync(session.Id, Friday);
        await WaitAndSendAsync();

        Assert.NotEmpty(_context.Mails);
        Assert.All(_context.Mails.SelectMany(mail => new[] { mail.Subject, mail.Text, mail.Html, mail.Calendar!.Content }), part =>
        {
            Assert.DoesNotContain("traitor", part, StringComparison.Ordinal);
            Assert.DoesNotContain("butler", part, StringComparison.Ordinal);
        });
    }

    [Fact]
    public async Task EncodesTheTitleKeepsItOnOneLineAndUsesOnlyColorsOfTheDesignSystem()
    {
        await CreateAsync(Friday, "<b>Heist</b>\r\nBcc: x@example.com");
        await WaitAndSendAsync();

        var mail = MailTo(_mira);
        Assert.DoesNotContain(mail.Subject, char.IsControl);
        Assert.DoesNotContain("<b>", mail.Html, StringComparison.Ordinal);
        var tokens = HexColor().Matches(await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "primitives.css"), Token))
            .Select(match => match.Value).ToHashSet(StringComparer.OrdinalIgnoreCase);
        Assert.All(HexColor().Matches(mail.Html), color => Assert.Contains(color.Value, tokens));
    }

    private SessionEditor Editor => _context.SessionEditor(_context.Sessions);

    private SessionMailer Mailer =>
        new(
            _context.SessionMails, _context.Sessions, _context.Campaigns, _context.Users, _preferences, _context.Outbox,
            _links, _context.Address, _context.MailSender, _context.Clock, _log);

    private MailMessage MailTo(User user) => Assert.Single(_context.Mails, mail => mail.To == user.Email);

    private void Prefers(User user, string locale, params NotificationKind[] muted) =>
        _preferences.FindAsync(user.Id, Arg.Any<CancellationToken>())
            .Returns(new UserPreferences(user.Id, null, locale, null, null, null, null, muted));

    private async Task<SessionId> CreateAsync(LocalDateTime? date, string title = "Session 1") =>
        SessionId.From((await new CreateSessionCommandHandler(
                _context.Campaigns, _context.Sessions, _context.Articles, _context.Worlds, _context.SessionResponses,
                _context.SessionNotifier, _context.Policy, _context.Clock)
            .Handle(new CreateSessionCommand(_campaign.Id, title, date), Token)).Id);

    private async Task<SessionId> AnnouncedAsync(LocalDateTime date)
    {
        var session = await CreateAsync(date);
        await WaitAndSendAsync();
        _context.Mails.Clear();

        return session;
    }

    private async Task ScheduleAsync(SessionId session, LocalDateTime date) =>
        await new ScheduleSessionCommandHandler(Editor, _context.Policy)
            .Handle(new ScheduleSessionCommand(session, date), Token);

    private async Task OpenPollAsync(SessionId session, LocalDateTime date) =>
        await new OpenDatePollCommandHandler(Editor, _context.Policy)
            .Handle(new OpenDatePollCommand(session, [date]), Token);

    private async Task ScheduleFromPollAsync(SessionId session) =>
        await new FixSessionDateCommandHandler(Editor, _context.Policy).Handle(
            new FixSessionDateCommand(session, _context.Sessions.Stored(session).LiveProposals.First().Id), Token);

    private async Task<CalendarEntry> NextEntryAsync()
    {
        _context.Mails.Clear();
        await WaitAndSendAsync();

        return CalendarEntry.Parse(MailTo(_mira).Calendar!.Content);
    }

    private async Task DeleteAsync(SessionId session) =>
        await new DeleteSessionCommandHandler(
                _context.Sessions, new SessionAccess(_context.Campaigns), _context.SessionNotifier, _context.Policy, _context.Clock)
            .Handle(new DeleteSessionCommand(session), Token);

    private async Task RestoreAsync(SessionId session) =>
        await new RestoreSessionCommandHandler(
                _context.Sessions, new SessionAccess(_context.Campaigns), _context.SessionResponses, _context.SessionNotifier,
                _context.Policy, _context.Clock)
            .Handle(new RestoreSessionCommand(session), Token);

    private Task WaitAndSendAsync()
    {
        _context.Clock.Advance(SessionMailOptions.DefaultQuietPeriod);
        return SendAsync();
    }

    private async Task SendAsync()
    {
        while (await Mailer.SendNextDueAsync(Token))
        {
        }
    }

    [GeneratedRegex("#[0-9a-fA-F]{6}")]
    private static partial Regex HexColor();
}
