namespace DmTool.Domain.RulePlugins.Themes;

public sealed class ThemePalette
{
    private readonly Dictionary<string, HexColor> _colors;

    private ThemePalette(Dictionary<string, HexColor> colors) => _colors = colors;

    public HexColor this[string token] => _colors[token];

    public static ThemePalette Resolve(PluginTheme theme, ThemeReference reference, ThemeMode mode)
    {
        var mix = reference.Mix;
        var colors = new Dictionary<string, HexColor>(reference.Neutral[mode], StringComparer.Ordinal);
        HexColor? Own(string token) => theme.Find(mode, token);

        var text = colors[ThemeToken.Text];
        var soft = mix.Soft[mode];
        if (Own(ThemeToken.Surface) is { } ownSurface)
        {
            colors[ThemeToken.Surface] = ownSurface;
            foreach (var (token, percent) in mix.Surface[mode])
            {
                colors[token] = ownSurface.Mix(text, percent);
            }

            foreach (var token in new[] { ThemeToken.Muted, ThemeToken.Success, ThemeToken.Warning, ThemeToken.Danger, ThemeToken.Info })
            {
                colors[token] = colors[token].Mix(text, mix.OnSurface[mode]);
            }
        }

        if (Own(ThemeToken.Border) is { } ownBorder)
        {
            colors[ThemeToken.Border] = ownBorder;
            colors[ThemeToken.BorderStrong] = ownBorder.Mix(text, mix.BorderStrong[mode]);
        }

        var surface = colors[ThemeToken.Surface];
        var accent = Own(ThemeToken.Accent) ?? colors[ThemeToken.Accent];
        var accentText = Own(ThemeToken.AccentText) ?? Own(ThemeToken.Accent) ?? colors[ThemeToken.AccentText];
        var brand = Own(ThemeToken.Brand) ?? Own(ThemeToken.Accent) ?? colors[ThemeToken.Brand];

        colors[ThemeToken.Accent] = accent;
        colors[ThemeToken.AccentContrast] = Own(ThemeToken.AccentContrast) ?? reference.AccentContrast;
        colors[ThemeToken.AccentText] = accentText;
        colors[ThemeToken.AccentHover] = Own(ThemeToken.AccentHover) ?? accentText.Mix(text, mix.AccentHover);
        colors[ThemeToken.AccentFilledHover] = accent.Mix(HexColor.Black, mix.AccentFilledHover);
        colors[ThemeToken.AccentSoft] = Own(ThemeToken.AccentSoft) ?? surface.Mix(accent, soft);
        colors[ThemeToken.Brand] = brand;
        colors[ThemeToken.BrandSoft] = Own(ThemeToken.BrandSoft) ?? surface.Mix(brand, soft);
        colors[ThemeToken.Divider] = Own(ThemeToken.Divider) ?? colors[ThemeToken.Border];
        colors[ThemeToken.Header] = Own(ThemeToken.Header) ?? surface;
        colors[ThemeToken.HeaderText] = Own(ThemeToken.HeaderText) ?? text;

        return new ThemePalette(colors);
    }
}
