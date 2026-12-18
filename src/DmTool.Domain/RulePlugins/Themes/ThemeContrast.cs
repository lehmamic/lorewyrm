namespace DmTool.Domain.RulePlugins.Themes;

public static class ThemeContrast
{
    public static IReadOnlyList<ContrastViolation> Check(PluginTheme theme, ThemeReference reference)
    {
        var pairs = reference.Pairs.Where(pair => pair.OnlyWith is null || theme.Has(pair.OnlyWith)).ToArray();
        return
        [
            .. from mode in new[] { ThemeMode.Dark, ThemeMode.Light }
            let palette = ThemePalette.Resolve(theme, reference, mode)
            from pair in pairs
            from foreground in pair.Foregrounds
            from background in pair.Backgrounds
            let ratio = palette[foreground].ContrastTo(palette[background])
            where ratio < pair.Minimum
            select new ContrastViolation(mode, foreground, background, ratio, pair.Minimum),
        ];
    }
}
