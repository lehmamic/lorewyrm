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

        Assert.True(preferences.Change(UserTheme.Light, "de", Now));

        Assert.Equal(UserTheme.Light, preferences.Theme);
        Assert.Equal("de", preferences.Locale);
        Assert.Equal(Now, preferences.UpdatedAt);
    }

    [Fact]
    public void KeepsAFieldWithoutAValue()
    {
        var preferences = new UserPreferences(UserId.New(), UserTheme.Light, "de", Now);

        Assert.True(preferences.Change(UserTheme.Dark, null, Now));
        Assert.True(preferences.Change(null, "en", Now));

        Assert.Equal(UserTheme.Dark, preferences.Theme);
        Assert.Equal("en", preferences.Locale);
    }

    [Fact]
    public void ReportsNoChangeForTheSameValues()
    {
        var preferences = new UserPreferences(UserId.New(), UserTheme.Light, "de", Now);

        Assert.False(preferences.Change(UserTheme.Light, "de", Now + Duration.FromHours(1)));
        Assert.False(preferences.Change(null, null, Now + Duration.FromHours(1)));
        Assert.Equal(Now, preferences.UpdatedAt);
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

        Assert.Throws<DomainException>(() => preferences.Change(UserTheme.Light, locale, Now));
        Assert.Null(preferences.Theme);
    }
}
