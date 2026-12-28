using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Tests.Sessions;

public sealed class SessionLogTests
{
    [Theory]
    [InlineData(SessionStatus.Played, "open", "", true)]
    [InlineData(SessionStatus.Scheduled, "open", "", false)]
    [InlineData(SessionStatus.Played, "", "hidden", false)]
    public void TheGroupReadsALogOfTheGameMasterOnlyWithATextOfAPlayedSession(
        SessionStatus status, string text, string secret, bool isRead)
    {
        var session = Session.Create(CampaignId.New(), "s", null, Now);
        var log = SessionLog.Create(
            session, UserId.New(), SessionLogKind.GameMaster, text, secret, null, Now);

        Assert.Equal(isRead, log.IsReadByGroup(status));
    }

    [Fact]
    public void ADiaryHeadIsSeenByItsAuthorAndOnceReleasedByEveryMember()
    {
        var author = UserId.New();
        var diary = new DiaryHead(SessionId.New(), author, CharacterId.New(), IsReleased: false);

        Assert.True(diary.IsVisibleTo(author, CampaignRole.Player));
        Assert.False(diary.IsVisibleTo(UserId.New(), CampaignRole.GameMaster));
        Assert.True((diary with { IsReleased = true }).IsVisibleTo(UserId.New(), CampaignRole.Player));
        Assert.False((diary with { IsReleased = true }).IsVisibleTo(UserId.New(), role: null));
    }

    private static readonly Instant Now = Instant.FromUtc(2026, 12, 4, 23, 0);
    private static readonly UserId Author = UserId.New();

    private readonly Session _session = Session.Create(CampaignId.New(), "Session 1", null, Now);

    [Fact]
    public void AnEntryIsNotEmptyAndHasLimits()
    {
        Assert.Throws<DomainException>(() => GameMasterLog(" ", null));
        Assert.Throws<DomainException>(() => Entry(text: null));
        Assert.Throws<DomainException>(() => Entry(text: new string('x', SessionLog.TextMaxLength + 1)));
        Assert.Throws<DomainException>(() => GameMasterLog(null, new string('x', SessionLog.SecretMaxLength + 1)));
        Assert.Throws<DomainException>(() => Entry((SessionLogKind)42));

        Assert.Equal(("", "The baron lies"), (GameMasterLog(null, " The baron lies ").Text, GameMasterLog(null, "The baron lies").Secret.Value));
    }

    [Fact]
    public void OnlyTheGameMasterLogHasASecretAndOnlyADiaryACharacter()
    {
        var character = CharacterId.New();

        Assert.Throws<DomainException>(() => SessionLog.Create(_session, Author, SessionLogKind.Notes, "x", "secret", null, Now));
        Assert.Throws<DomainException>(() => SessionLog.Create(_session, Author, SessionLogKind.Summary, "x", null, character, Now));
        Assert.Throws<DomainException>(() => SessionLog.Create(_session, Author, SessionLogKind.GameMaster, "x", null, character, Now));
        Assert.Equal(character, SessionLog.Create(_session, Author, SessionLogKind.Diary, "x", null, character, Now).CharacterId);
    }

    [Fact]
    public void APlayerEntryNeverBecomesAGameMasterLog()
    {
        var entry = Entry();
        entry.Change(SessionLogKind.Summary, "Short", null, null, Now);
        Assert.Equal((SessionLogKind.Summary, "Short"), (entry.Kind, entry.Text));

        Assert.Throws<DomainException>(() => entry.Change(SessionLogKind.GameMaster, "x", null, null, Now));
        Assert.Throws<DomainException>(() => GameMasterLog("x", null).Change(SessionLogKind.Notes, "x", null, null, Now));
    }

    [Fact]
    public void EachKindHasItsOwnRelease()
    {
        Assert.Throws<DomainException>(() => GameMasterLog("x", "y").SetRelease(true, Now));
        Assert.Throws<DomainException>(() => Entry().SetSecretRelease(true, Now));
        Assert.Throws<DomainException>(() => GameMasterLog("x", null).SetSecretRelease(true, Now));
    }

    [Fact]
    public void ANewSecretAfterARemovedOneIsHiddenAgain()
    {
        var log = GameMasterLog("x", "Old");
        Assert.Null(log.ReleasedSecret);
        log.SetSecretRelease(true, Now);
        Assert.Equal("Old", log.ReleasedSecret);

        log.Change(SessionLogKind.GameMaster, "x", null, null, Now);
        log.Change(SessionLogKind.GameMaster, "x", "New", null, Now);

        Assert.Null(log.ReleasedSecret);
    }

    [Fact]
    public void ADeletedEntryDoesNotChangeUntilItIsRestored()
    {
        var entry = Entry();
        entry.Delete(Now);

        Assert.Throws<DomainException>(() => entry.Change(SessionLogKind.Diary, "x", null, null, Now));
        Assert.Throws<DomainException>(() => entry.SetRelease(true, Now));
        Assert.Throws<DomainException>(() => entry.Delete(Now));

        entry.Restore(Now);
        entry.SetRelease(true, Now);
        Assert.True(entry.IsReleased);
    }

    [Theory]
    [InlineData(SessionStatus.Draft, false)]
    [InlineData(SessionStatus.DatePoll, false)]
    [InlineData(SessionStatus.Scheduled, false)]
    [InlineData(SessionStatus.Played, true)]
    public void PlayersReadTheGameMasterLogOnceTheSessionIsPlayed(SessionStatus status, bool isVisible)
    {
        var log = GameMasterLog("x", "y");

        Assert.Equal(isVisible, log.IsVisibleTo(UserId.New(), CampaignRole.Player, status));
        Assert.True(log.IsVisibleTo(UserId.New(), CampaignRole.GameMaster, status));
        Assert.True(log.IsVisibleTo(Author, CampaignRole.Player, status));
        Assert.False(log.IsVisibleTo(UserId.New(), role: null, status));
        Assert.False(log.IsVisibleTo(Author, role: null, status));
    }

    [Fact]
    public void ALogWithOnlyASecretPartStaysInvisibleUntilItsRelease()
    {
        var log = GameMasterLog(null, "y");
        Assert.False(log.IsVisibleTo(UserId.New(), CampaignRole.Player, SessionStatus.Played));

        log.SetSecretRelease(true, Now);

        Assert.True(log.IsVisibleTo(UserId.New(), CampaignRole.Player, SessionStatus.Played));
        Assert.False(log.IsVisibleTo(UserId.New(), CampaignRole.Player, SessionStatus.Scheduled));
    }

    [Theory]
    [InlineData(CampaignRole.GameMaster)]
    [InlineData(CampaignRole.Player)]
    public void APlayerEntryIsPrivateUntilItsRelease(CampaignRole role)
    {
        var entry = Entry();
        Assert.True(entry.IsVisibleTo(Author, CampaignRole.Player, SessionStatus.Played));
        Assert.False(entry.IsVisibleTo(UserId.New(), role, SessionStatus.Played));

        entry.SetRelease(true, Now);
        Assert.True(entry.IsVisibleTo(UserId.New(), role, SessionStatus.Draft));

        entry.SetRelease(false, Now);
        Assert.False(entry.IsVisibleTo(UserId.New(), role, SessionStatus.Played));

        entry.SetRelease(true, Now);
        entry.Delete(Now);
        Assert.False(entry.IsVisibleTo(UserId.New(), role, SessionStatus.Played));
    }

    [Fact]
    public void AReleasedEntryIsSharedSinceItsReleaseAndNeitherAnEditNorASecondReleaseMovesIt()
    {
        var entry = Entry();
        Assert.Null(entry.SharedSince(_session));

        entry.SetRelease(true, Later(1));
        entry.SetRelease(true, Later(2));
        entry.Change(SessionLogKind.Diary, "Edited", null, null, Later(3));
        Assert.Equal(Later(1), entry.SharedSince(_session));

        entry.SetRelease(false, Later(4));
        Assert.Null(entry.SharedSince(_session));
        entry.SetRelease(true, Later(5));
        Assert.Equal(Later(5), entry.SharedSince(_session));

        entry.Delete(Later(6));
        Assert.Null(entry.SharedSince(_session));
    }

    [Fact]
    public void AGameMasterLogIsSharedSinceTheSessionWasPlayedOrItsCreationIfThatWasLater()
    {
        _session.Schedule(new LocalDateTime(2026, 12, 4, 19, 0), Now);
        var early = GameMasterLog("x", null);
        Assert.Null(early.SharedSince(_session));

        _session.MarkPlayed(Later(1));
        var late = SessionLog.Create(_session, Author, SessionLogKind.GameMaster, "y", null, null, Later(2));
        early.Change(SessionLogKind.GameMaster, "Edited", null, null, Later(3));
        _session.Rename("Renamed", Later(3));
        Assert.Equal((Later(1), Later(2)), (early.SharedSince(_session), late.SharedSince(_session)));

        _session.ReopenPlayed(Later(4));
        Assert.Null(early.SharedSince(_session));
        _session.MarkPlayed(Later(5));
        Assert.Equal(Later(5), early.SharedSince(_session));
    }

    [Fact]
    public void AGameMasterLogWithOnlyASecretPartIsSharedOnceThatPartIsReleased()
    {
        _session.Schedule(new LocalDateTime(2026, 12, 4, 19, 0), Now);
        _session.MarkPlayed(Later(1));
        var log = GameMasterLog(null, "y");
        Assert.Null(log.SharedSince(_session));

        log.SetSecretRelease(true, Later(2));

        Assert.Equal(Later(1), log.SharedSince(_session));
    }

    [Fact]
    public void DataWithoutTheNewInstantsCountsFromItsCreation()
    {
        var played = new Session(
            SessionId.New(), CampaignId.New(), "Old", SessionStatus.Played, null, [], SessionPlan.Empty,
            Later(9), updatedAt: null, deletedAt: null);
        var entry = new SessionLog(
            SessionLogId.New(), played.Id, played.CampaignId, Author, SessionLogKind.Notes, null, "x", "", true, false,
            Now, updatedAt: Later(2), deletedAt: null);
        var log = new SessionLog(
            SessionLogId.New(), played.Id, played.CampaignId, Author, SessionLogKind.GameMaster, null, "x", "", false, false,
            Now, updatedAt: Later(2), deletedAt: null);

        entry.SetRelease(true, Later(3));

        Assert.Equal((Now, Now), (entry.SharedSince(played), log.SharedSince(played)));
    }

    private static Instant Later(int hours) => Now + Duration.FromHours(hours);

    private SessionLog GameMasterLog(string? text, string? secret) =>
        SessionLog.Create(_session, Author, SessionLogKind.GameMaster, text, secret, null, Now);

    private SessionLog Entry(SessionLogKind kind = SessionLogKind.Diary, string? text = "Dear diary") =>
        SessionLog.Create(_session, Author, kind, text, null, null, Now);
}
