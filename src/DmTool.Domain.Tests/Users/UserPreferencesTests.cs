using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Tests.Users;

public sealed class UserPreferencesTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 15, 10, 0);

    [Fact]
    public void ChangesBothValues()
    {
        var preferences = UserPreferences.For(UserId.New());

        Assert.True(preferences.Change(UserTheme.Light, "de", null, null, null, Now));

        Assert.Equal(UserTheme.Light, preferences.Theme);
        Assert.Equal("de", preferences.Locale);
        Assert.Equal(Now, preferences.UpdatedAt);
    }

    [Fact]
    public void KeepsAFieldWithoutAValue()
    {
        var preferences = new UserPreferences(UserId.New(), UserTheme.Light, "de", null, null, null, Now);

        Assert.True(preferences.Change(UserTheme.Dark, null, null, null, null, Now));
        Assert.True(preferences.Change(null, "en", null, null, null, Now));

        Assert.Equal(UserTheme.Dark, preferences.Theme);
        Assert.Equal("en", preferences.Locale);
    }

    [Fact]
    public void ReportsNoChangeForTheSameValues()
    {
        var preferences = new UserPreferences(UserId.New(), UserTheme.Light, "de", null, null, null, Now);

        Assert.False(preferences.Change(UserTheme.Light, "de", null, null, null, Now + Duration.FromHours(1)));
        Assert.False(preferences.Change(null, null, null, null, null, Now + Duration.FromHours(1)));
        Assert.Equal(Now, preferences.UpdatedAt);
    }

    [Fact]
    public void DismissesTheStudioHintAndKeepsItDismissed()
    {
        var preferences = UserPreferences.For(UserId.New());

        Assert.Null(preferences.StudioHintDismissed);
        Assert.True(preferences.Change(null, null, true, null, null, Now));
        Assert.False(preferences.Change(null, null, true, null, null, Now + Duration.FromHours(1)));
        Assert.True(preferences.Change(UserTheme.Dark, null, null, null, null, Now));

        Assert.True(preferences.StudioHintDismissed);
    }

    [Fact]
    public void ChangesTheMeasurementSystemAndKeepsItWithoutAValue()
    {
        var preferences = UserPreferences.For(UserId.New());

        Assert.Null(preferences.MeasurementSystem);
        Assert.True(preferences.Change(null, null, null, MeasurementSystem.Metric, null, Now));
        Assert.False(preferences.Change(null, null, null, MeasurementSystem.Metric, null, Now + Duration.FromHours(1)));
        Assert.True(preferences.Change(UserTheme.Dark, null, null, null, null, Now));
        Assert.Equal(MeasurementSystem.Metric, preferences.MeasurementSystem);

        Assert.True(preferences.Change(null, null, null, MeasurementSystem.Imperial, null, Now));
        Assert.Equal(MeasurementSystem.Imperial, preferences.MeasurementSystem);
    }

    [Fact]
    public void ChangesThePaperFormatAndKeepsItWithoutAValue()
    {
        var preferences = UserPreferences.For(UserId.New());

        Assert.Null(preferences.PaperFormat);
        Assert.True(preferences.Change(null, null, null, null, PaperFormat.A4, Now));
        Assert.False(preferences.Change(null, null, null, null, PaperFormat.A4, Now + Duration.FromHours(1)));
        Assert.True(preferences.Change(UserTheme.Dark, null, null, null, null, Now));
        Assert.Equal(PaperFormat.A4, preferences.PaperFormat);

        Assert.True(preferences.Change(null, null, null, null, PaperFormat.Letter, Now));
        Assert.Equal(PaperFormat.Letter, preferences.PaperFormat);
    }

    [Fact]
    public void MutesEveryKindOfMailOnlyOnce()
    {
        var preferences = UserPreferences.For(UserId.New());

        Assert.Empty(preferences.MutedMails);
        Assert.True(preferences.MuteMails(
            [NotificationKind.SessionMoved, NotificationKind.PollOpened, NotificationKind.SessionMoved], Now));
        Assert.Equal([NotificationKind.PollOpened, NotificationKind.SessionMoved], preferences.MutedMails);

        Assert.False(preferences.MuteMails(
            [NotificationKind.SessionMoved, NotificationKind.PollOpened], Now + Duration.FromHours(1)));
        Assert.Equal(Now, preferences.UpdatedAt);
        Assert.True(preferences.MuteMails([], Now));
        Assert.Empty(preferences.MutedMails);
    }

    [Fact]
    public void MutesOnlyWhatHasAMail()
    {
        var preferences = UserPreferences.For(UserId.New());

        Assert.Throws<DomainException>(() =>
            preferences.MuteMails([NotificationKind.PollOpened, NotificationKind.DateProposed], Now));
        Assert.Empty(preferences.MutedMails);
    }

    [Theory]
    [InlineData("de")]
    [InlineData("de-CH")]
    [InlineData("zh-Hant-TW")]
    public void AcceptsALanguageTag(string locale) => Assert.True(UserPreferences.IsLocale(locale));

    [Theory]
    [InlineData("")]
    [InlineData("d")]
    [InlineData("de_CH")]
    [InlineData("de\n")]
    [InlineData("de en")]
    [InlineData("zh-Hant-TWN")]
    public void RejectsEverythingElse(string locale)
    {
        var preferences = UserPreferences.For(UserId.New());

        Assert.Throws<DomainException>(() => preferences.Change(UserTheme.Light, locale, null, null, null, Now));
        Assert.Null(preferences.Theme);
    }
}
