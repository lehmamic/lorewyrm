using DmTool.Application.Sessions;
using DmTool.Domain.Invitations;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Tests.Sessions;

public sealed class SessionNewsTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 9, 0);
    private static readonly LocalDateTime Friday = new(2026, 12, 4, 19, 0);
    private static readonly LocalDateTime NextFriday = new(2026, 12, 11, 19, 0);
    private static readonly DateProposalId Proposal = DateProposalId.New();

    private static readonly Dictionary<string, SessionSnapshot> States = new()
    {
        ["new"] = SessionSnapshot.New,
        ["draft"] = Live(SessionStatus.Draft),
        ["poll"] = Live(SessionStatus.DatePoll, proposals: Proposal),
        ["other poll"] = Live(SessionStatus.DatePoll, proposals: DateProposalId.New()),
        ["longer poll"] = Live(SessionStatus.DatePoll, proposals: [Proposal, DateProposalId.New()]),
        ["friday"] = Live(SessionStatus.Scheduled, Friday),
        ["next friday"] = Live(SessionStatus.Scheduled, NextFriday),
        ["played"] = Live(SessionStatus.Played, Friday),
        ["deleted draft"] = Deleted(SessionStatus.Draft),
        ["deleted poll"] = Deleted(SessionStatus.DatePoll, null, Proposal),
        ["deleted friday"] = Deleted(SessionStatus.Scheduled, Friday),
        ["deleted played"] = Deleted(SessionStatus.Played, Friday),
    };

    [Theory]
    [InlineData("new", "draft")]
    [InlineData("new", "poll", NotificationKind.PollOpened)]
    [InlineData("new", "friday", NotificationKind.SessionCreated, "friday")]
    [InlineData("new", "deleted friday")]
    [InlineData("new", "deleted poll")]
    [InlineData("draft", "draft")]
    [InlineData("draft", "poll", NotificationKind.PollOpened)]
    [InlineData("draft", "friday", NotificationKind.DateFixed, "friday")]
    [InlineData("draft", "played")]
    [InlineData("draft", "deleted draft")]
    [InlineData("poll", "draft")]
    [InlineData("poll", "poll")]
    [InlineData("poll", "longer poll")]
    [InlineData("poll", "other poll", NotificationKind.PollOpened)]
    [InlineData("poll", "friday", NotificationKind.DateFixed, "friday")]
    [InlineData("poll", "deleted poll", NotificationKind.SessionCancelled)]
    [InlineData("poll", "deleted friday", NotificationKind.SessionCancelled)]
    [InlineData("friday", "draft", NotificationKind.SessionCancelled, "friday")]
    [InlineData("friday", "poll", NotificationKind.PollOpened, null, "friday")]
    [InlineData("friday", "friday")]
    [InlineData("friday", "next friday", NotificationKind.SessionMoved, "next friday", "friday")]
    [InlineData("friday", "played")]
    [InlineData("friday", "deleted friday", NotificationKind.SessionCancelled, "friday")]
    [InlineData("friday", "deleted draft", NotificationKind.SessionCancelled, "friday")]
    [InlineData("played", "friday")]
    [InlineData("played", "next friday", NotificationKind.SessionMoved, "next friday", "friday")]
    [InlineData("played", "deleted played")]
    [InlineData("deleted draft", "draft")]
    [InlineData("deleted poll", "poll", NotificationKind.PollOpened)]
    [InlineData("deleted friday", "friday", NotificationKind.DateFixed, "friday")]
    [InlineData("deleted friday", "deleted friday")]
    [InlineData("deleted played", "played")]
    public void SaysWhatIsNew(
        string before, string after, NotificationKind? kind = null, string? date = null, string? formerDate = null) =>
        Assert.Equal(
            kind is { } expected ? new SessionNews(expected, DateOf(date), DateOf(formerDate)) : null,
            SessionNews.Between(States[before], States[after], Now));

    [Theory]
    [InlineData(4, true)]
    [InlineData(5, true)]
    [InlineData(6, false)]
    public void ACancelledSessionIsNewsUntilADayAfterItsDate(int day, bool isNews)
    {
        var now = Instant.FromUtc(2026, 12, day, 23, 0);

        Assert.Equal(isNews, SessionNews.Between(States["friday"], States["deleted friday"], now) is not null);
        Assert.Equal(isNews, SessionNews.Between(States["friday"], States["draft"], now) is not null);
    }

    [Theory]
    [InlineData("new", "friday")]
    [InlineData("draft", "friday")]
    [InlineData("poll", "friday")]
    [InlineData("deleted friday", "friday")]
    [InlineData("friday", "next friday")]
    public void ADateThatIsOverIsNoNews(string before, string after)
    {
        var now = Instant.FromUtc(2026, 12, 20, 9, 0);

        Assert.Null(SessionNews.Between(States[before], States[after], now));
    }

    [Theory]
    [InlineData("friday", "next friday")]
    [InlineData("next friday", "friday")]
    public void AMoveIsNewsWhenOneOfItsDatesIsAhead(string before, string after)
    {
        var now = Instant.FromUtc(2026, 12, 9, 9, 0);

        Assert.Equal(NotificationKind.SessionMoved, SessionNews.Between(States[before], States[after], now)?.Kind);
    }

    [Fact]
    public void ACancelledPollThatIsTakenBackIsNoNews()
    {
        var cancelled = States["draft"] with { ProposalIds = States["poll"].ProposalIds, PollCancelledAt = Now };
        var tooLate = Now + MembershipLimits.UndoWindow + Duration.FromSeconds(1);

        Assert.Null(SessionNews.Between(cancelled, States["poll"], Now));
        Assert.Equal(NotificationKind.PollOpened, SessionNews.Between(cancelled, States["poll"], tooLate)?.Kind);
        Assert.Equal(NotificationKind.PollOpened, SessionNews.Between(cancelled, States["other poll"], Now)?.Kind);
    }

    private static LocalDateTime? DateOf(string? state) => state is null ? null : States[state].Date;

    private static SessionSnapshot Live(
        SessionStatus status, LocalDateTime? date = null, params DateProposalId[] proposals) =>
        new(SessionPresence.Live, status, date, proposals.ToHashSet(), null);

    private static SessionSnapshot Deleted(
        SessionStatus status, LocalDateTime? date = null, params DateProposalId[] proposals) =>
        Live(status, date, proposals) with { Presence = SessionPresence.Deleted };
}
