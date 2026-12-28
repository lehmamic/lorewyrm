using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Domain.Tests.Sessions;

public sealed class SessionTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 9, 0);
    private static readonly LocalDateTime Friday = new(2026, 12, 4, 19, 0);
    private static readonly LocalDateTime Saturday = new(2026, 12, 5, 19, 0);
    private static readonly UserId Player = UserId.New();

    private static readonly Dictionary<string, Action<Session>> Actions = new()
    {
        ["schedule"] = session => session.Schedule(Saturday, Now),
        ["clearDate"] = session => session.ClearDate(Now),
        ["openPoll"] = session => session.OpenPoll([Friday], Now),
        ["cancelPoll"] = session => session.CancelPoll(Now),
        ["reopenPoll"] = session => session.ReopenPoll(Now),
        ["fixDate"] = session => session.FixDate(session.Proposals[0].Id, Now),
        ["markPlayed"] = session => session.MarkPlayed(Now),
        ["reopenPlayed"] = session => session.ReopenPlayed(Now),
    };

    [Fact]
    public void KeepsWhenItWasMarkedAsPlayedOnlyWhileItIsPlayed()
    {
        var session = Create(Friday);
        Assert.Null(session.PlayedAt);

        session.MarkPlayed(Now);
        session.Rename("Later", Now + Duration.FromHours(1));
        Assert.Equal(Now, session.PlayedAt);

        session.ReopenPlayed(Now);
        Assert.Null(session.PlayedAt);
        session.MarkPlayed(Now + Duration.FromHours(2));
        Assert.Equal(Now + Duration.FromHours(2), session.PlayedAt);
    }

    [Fact]
    public void StartsAsADraftOrScheduled()
    {
        Assert.Equal(SessionStatus.Draft, Create().Status);
        var scheduled = Create(Friday);
        Assert.Equal((SessionStatus.Scheduled, Friday), (scheduled.Status, scheduled.Date!.Value));
        Assert.Throws<DomainException>(() => Session.Create(CampaignId.New(), "  ", null, Now));
    }

    [Theory]
    [InlineData(SessionStatus.Draft, "schedule", SessionStatus.Scheduled)]
    [InlineData(SessionStatus.Draft, "openPoll", SessionStatus.DatePoll)]
    [InlineData(SessionStatus.Draft, "reopenPoll", SessionStatus.DatePoll)]
    [InlineData(SessionStatus.Scheduled, "schedule", SessionStatus.Scheduled)]
    [InlineData(SessionStatus.Scheduled, "clearDate", SessionStatus.Draft)]
    [InlineData(SessionStatus.Scheduled, "openPoll", SessionStatus.DatePoll)]
    [InlineData(SessionStatus.Scheduled, "reopenPoll", SessionStatus.DatePoll)]
    [InlineData(SessionStatus.Scheduled, "markPlayed", SessionStatus.Played)]
    [InlineData(SessionStatus.DatePoll, "cancelPoll", SessionStatus.Draft)]
    [InlineData(SessionStatus.DatePoll, "fixDate", SessionStatus.Scheduled)]
    [InlineData(SessionStatus.Played, "reopenPlayed", SessionStatus.Scheduled)]
    public void AllowsTheStepsOfTheLifecycle(SessionStatus from, string action, SessionStatus to)
    {
        var session = In(from);

        Actions[action](session);

        Assert.Equal(to, session.Status);
        Assert.Equal(to is SessionStatus.Scheduled or SessionStatus.Played, session.Date is not null);
    }

    [Theory]
    [InlineData(SessionStatus.Draft, "clearDate", "cancelPoll", "fixDate", "markPlayed", "reopenPlayed")]
    [InlineData(SessionStatus.DatePoll, "schedule", "clearDate", "openPoll", "reopenPoll", "markPlayed", "reopenPlayed")]
    [InlineData(SessionStatus.Scheduled, "cancelPoll", "fixDate", "reopenPlayed")]
    [InlineData(SessionStatus.Played, "schedule", "clearDate", "openPoll", "cancelPoll", "reopenPoll", "fixDate", "markPlayed")]
    public void RefusesEveryOtherStep(SessionStatus from, params string[] actions)
    {
        foreach (var action in actions)
        {
            var session = In(from);

            Assert.Throws<DomainException>(() => Actions[action](session));
            Assert.Equal(from, session.Status);
        }
    }

    [Fact]
    public void ADeletedSessionCannotChangeUntilItIsRestored()
    {
        var session = Create(Friday);
        session.Delete(Now);

        Assert.Throws<DomainException>(() => session.Rename("Other", Now));
        Assert.Throws<DomainException>(() => session.MarkPlayed(Now));
        Assert.Throws<DomainException>(() => session.ChangeGuestWorld(WorldId.New(), Now));

        session.Restore(Now);
        session.Rename(" Other ", Now);
        Assert.Equal("Other", session.Title);
    }

    [Fact]
    public void APollStartsWithOneToTenDistinctDates()
    {
        Assert.Throws<DomainException>(() => Create().OpenPoll([], Now));
        Assert.Throws<DomainException>(() => Create().OpenPoll([Friday, Friday], Now));
        Assert.Throws<DomainException>(() => Create().OpenPoll(Days(11), Now));

        var session = Create();
        session.OpenPoll(Days(10), Now);
        Assert.Equal(10, session.Proposals.Count);
        Assert.Throws<DomainException>(() => session.AddProposal(Saturday.PlusYears(1), Now));
    }

    [Fact]
    public void PlayersFillThePollUpToTwentyDates()
    {
        var session = Create();
        session.OpenPoll(Days(10), Now);

        foreach (var date in Days(20).Skip(10))
        {
            session.ProposeDate(date, Player, Now);
        }

        Assert.Throws<DomainException>(() => session.ProposeDate(Friday.PlusYears(1), Player, Now));
        Assert.Equal(20, session.LiveProposals.Count());
    }

    [Fact]
    public void AProposalOfAPlayerCountsAsTheirYes()
    {
        var session = In(SessionStatus.DatePoll);

        session.ProposeDate(Saturday, Player, Now);

        var proposal = session.Proposals[^1];
        Assert.Equal(Player, proposal.ProposedBy);
        Assert.Equal(DateVote.Yes, proposal.Votes[Player]);
        Assert.Throws<DomainException>(() => session.ProposeDate(Saturday, UserId.New(), Now));
    }

    [Fact]
    public void AVoteCanBeChangedAndWithdrawn()
    {
        var session = In(SessionStatus.DatePoll);
        var id = session.Proposals[0].Id;

        session.Vote(id, Player, DateVote.Maybe, Now);
        session.Vote(id, Player, DateVote.No, Now);
        Assert.Equal(DateVote.No, Assert.Single(session.Proposals[0].Votes).Value);

        session.Vote(id, Player, null, Now);
        Assert.Empty(session.Proposals[0].Votes);
        Assert.Throws<DomainException>(() => session.Vote(DateProposalId.New(), Player, DateVote.Yes, Now));
        Assert.Throws<DomainException>(() => session.Vote(id, Player, (DateVote)9, Now));
    }

    [Fact]
    public void VotesSurviveRemovingAndCancelling()
    {
        var session = Create();
        session.OpenPoll([Friday, Saturday], Now);
        var id = session.Proposals[0].Id;
        session.Vote(id, Player, DateVote.Yes, Now);

        session.RemoveProposal(id, Now);
        Assert.Throws<DomainException>(() => session.Vote(id, Player, DateVote.No, Now));
        Assert.Throws<DomainException>(() => session.FixDate(id, Now));
        Assert.Throws<DomainException>(() => session.RemoveProposal(session.Proposals[1].Id, Now));
        session.RestoreProposal(id, Now);
        session.CancelPoll(Now);
        session.ReopenPoll(Now);

        Assert.Equal(DateVote.Yes, session.Proposals[0].Votes[Player]);
        Assert.Equal(2, session.LiveProposals.Count());
    }

    [Fact]
    public void ARemovedDateIsNotRestoredNextToTheSameDate()
    {
        var session = Create();
        session.OpenPoll([Friday, Saturday], Now);
        var id = session.Proposals[0].Id;
        session.RemoveProposal(id, Now);
        session.AddProposal(Friday, Now);

        Assert.Throws<DomainException>(() => session.RestoreProposal(id, Now));
    }

    [Fact]
    public void RemovedDatesAreForgottenLater()
    {
        var session = Create();
        session.OpenPoll([Friday, Saturday], Now);
        var id = session.Proposals[0].Id;
        session.RemoveProposal(id, Now);

        session.AddProposal(Friday.PlusDays(7), Now.Plus(Duration.FromHours(1)));

        Assert.DoesNotContain(session.Proposals, proposal => proposal.Id == id);
    }

    [Fact]
    public void ANewPollReplacesTheOldDates()
    {
        var session = In(SessionStatus.Scheduled);

        session.OpenPoll([Saturday], Now);

        Assert.Equal([Saturday], session.Proposals.Select(proposal => proposal.Date));
    }

    [Fact]
    public void OnlyAKeptPollCanBeReopened()
    {
        Assert.False(Create().CanReopenPoll);
        Assert.Throws<DomainException>(() => Create().ReopenPoll(Now));
        Assert.True(In(SessionStatus.Scheduled).CanReopenPoll);
        Assert.False(In(SessionStatus.Played).CanReopenPoll);
    }

    [Fact]
    public void ThePlanKeepsItsPartsApart()
    {
        var session = Create();
        var (start, next, world) = (ArticleId.New(), ArticleId.New(), WorldId.New());
        var task = new PrepTask(PrepTaskId.New(), "  Print maps ", false);

        session.ChangeScenes(start, [next, start], Now);
        session.ChangePrepTasks([task], Now);
        session.ChangeGuestWorld(world, Now);

        var plan = session.Plan.Value;
        Assert.Equal(start, plan.StartSceneId);
        Assert.Equal([next, start], plan.ExpectedSceneIds);
        Assert.Equal([task with { Text = "Print maps" }], plan.PrepTasks);
        Assert.Equal(world, plan.GuestWorldId);
    }

    [Fact]
    public void ThePlanHasLimits()
    {
        var session = Create();
        var scene = ArticleId.New();
        var task = new PrepTask(PrepTaskId.New(), "Print maps", false);

        Assert.Throws<DomainException>(() => session.ChangeScenes(null, [scene, scene], Now));
        Assert.Throws<DomainException>(() =>
            session.ChangeScenes(null, [.. Enumerable.Range(0, 31).Select(_ => ArticleId.New())], Now));
        Assert.Throws<DomainException>(() => session.ChangePrepTasks([task, task], Now));
        Assert.Throws<DomainException>(() => session.ChangePrepTasks([task with { Text = " " }], Now));
        Assert.Throws<DomainException>(() => session.ChangePrepTasks([task with { Text = new string('x', 301) }], Now));
        Assert.Throws<DomainException>(() =>
            session.ChangePrepTasks([.. Enumerable.Range(0, 51).Select(_ => task with { Id = PrepTaskId.New() })], Now));
    }

    private static LocalDateTime[] Days(int count) => [.. Enumerable.Range(0, count).Select(Friday.PlusDays)];

    private static Session Create(LocalDateTime? date = null) => Session.Create(CampaignId.New(), "Session 1", date, Now);

    private static Session In(SessionStatus status)
    {
        var session = Create();
        session.OpenPoll([Friday], Now);

        if (status == SessionStatus.DatePoll)
        {
            return session;
        }

        if (status == SessionStatus.Draft)
        {
            session.CancelPoll(Now);
            return session;
        }

        session.FixDate(session.Proposals[0].Id, Now);

        if (status == SessionStatus.Played)
        {
            session.MarkPlayed(Now);
        }

        return session;
    }
}
