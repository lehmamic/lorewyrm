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

        if (Own(ThemeToken.SurfaceTint) is { } tint)
        {
            foreach (var token in reference.Tinted)
            {
                colors[token] = colors[token].Mix(tint, mix.Tint);
            }

            colors[ThemeToken.Muted] = colors[ThemeToken.Muted].Mix(colors[ThemeToken.Text], mix.Muted);
            foreach (var token in reference.Status)
            {
                colors[token] = colors[token].Mix(colors[ThemeToken.Text], mix.Status);
            }
        }

        var soft = mix.Soft[mode];
        var surface = colors[ThemeToken.Surface];
        var accent = Own(ThemeToken.Accent) ?? colors[ThemeToken.Accent];
        var accentText = Own(ThemeToken.AccentText) ?? Own(ThemeToken.Accent) ?? colors[ThemeToken.AccentText];
        var brand = Own(ThemeToken.Brand) ?? Own(ThemeToken.Accent) ?? colors[ThemeToken.Brand];

        colors[ThemeToken.Accent] = accent;
        colors[ThemeToken.AccentContrast] = Own(ThemeToken.AccentContrast) ?? reference.AccentContrast;
        colors[ThemeToken.AccentText] = accentText;
        colors[ThemeToken.AccentHover] = Own(ThemeToken.AccentHover) ?? accentText.Mix(colors[ThemeToken.Text], mix.AccentHover);
        colors[ThemeToken.AccentFilledHover] = accent.Mix(HexColor.Black, mix.AccentFilledHover);
        colors[ThemeToken.AccentSoft] = Own(ThemeToken.AccentSoft) ?? surface.Mix(accent, soft);
        colors[ThemeToken.Brand] = brand;
        colors[ThemeToken.BrandSoft] = Own(ThemeToken.BrandSoft) ?? surface.Mix(brand, soft);

        return new ThemePalette(colors);
    }
}
