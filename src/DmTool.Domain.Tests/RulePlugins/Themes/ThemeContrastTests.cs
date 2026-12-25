using DmTool.Domain.RulePlugins.Themes;

namespace DmTool.Domain.Tests.RulePlugins.Themes;

public sealed class ThemeContrastTests
{
    private static readonly HexColor White = HexColor.Parse("#ffffff");

    [Theory]
    [InlineData("#e5484d", "3.91")]
    [InlineData("#d13438", "4.93")]
    [InlineData("#000000", "21.00")]
    public void ComputesTheWcagRatioAgainstWhite(string color, string ratio) =>
        Assert.Equal(ratio, ContrastViolation.Format(White.ContrastTo(HexColor.Parse(color))));

    [Fact]
    public void NamesModePairAndRatioOfAViolation()
    {
        var violation = Assert.Single(ThemeContrast.Check(Theme(dark: "#e5484d", light: "#b3261e"), Reference()));

        Assert.Equal("theme dark: accent-contrast on accent is 3.91, needs 4.5", violation.ToString());
    }

    [Fact]
    public void AcceptsAnAccentWithEnoughContrastInBothModes() =>
        Assert.Empty(ThemeContrast.Check(Theme(dark: "#d13438", light: "#b3261e"), Reference()));

    [Fact]
    public void SkipsAPairWhoseTokenTheThemeDoesNotSet() =>
        Assert.Empty(ThemeContrast.Check(new PluginTheme(PerMode([], [])), Reference()));

    [Theory]
    [InlineData("red")]
    [InlineData("#fff")]
    [InlineData("#gggggg")]
    public void RejectsAnythingButSixHexDigits(string value) =>
        Assert.Throws<DomainException>(() => HexColor.Parse(value));

    private static PluginTheme Theme(string dark, string light) =>
        new(PerMode(
            new() { [ThemeToken.Accent] = HexColor.Parse(dark) },
            new() { [ThemeToken.Accent] = HexColor.Parse(light) }));

    private static ThemeReference Reference()
    {
        var neutral = new[]
            {
                ThemeToken.Surface, ThemeToken.Border, ThemeToken.BorderStrong, ThemeToken.Text, ThemeToken.Accent,
                ThemeToken.AccentText, ThemeToken.Brand,
            }
            .ToDictionary(token => token, _ => HexColor.Parse("#3b82f6"));

        return new ThemeReference(
            PerMode(neutral, neutral),
            White,
            new ThemeMix(25, 12, Percent(14, 8), new Dictionary<ThemeMode, IReadOnlyDictionary<string, int>>(), Percent(20, 20), Percent(8, 10)),
            [new ContrastPair([ThemeToken.AccentContrast], [ThemeToken.Accent], 4.5, ThemeToken.Accent)]);
    }

    private static Dictionary<ThemeMode, int> Percent(int dark, int light) =>
        new() { [ThemeMode.Dark] = dark, [ThemeMode.Light] = light };

    private static Dictionary<ThemeMode, IReadOnlyDictionary<string, HexColor>> PerMode(
        Dictionary<string, HexColor> dark, Dictionary<string, HexColor> light) =>
        new() { [ThemeMode.Dark] = dark, [ThemeMode.Light] = light };
}
