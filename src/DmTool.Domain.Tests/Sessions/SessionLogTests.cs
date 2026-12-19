using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Tests.Sessions;

public sealed class SessionLogTests
{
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

    private SessionLog GameMasterLog(string? text, string? secret) =>
        SessionLog.Create(_session, Author, SessionLogKind.GameMaster, text, secret, null, Now);

    private SessionLog Entry(SessionLogKind kind = SessionLogKind.Diary, string? text = "Dear diary") =>
        SessionLog.Create(_session, Author, kind, text, null, null, Now);
}
