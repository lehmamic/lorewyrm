namespace DmTool.Domain.RulePlugins.Themes;

public sealed record ThemeMix(
    int AccentHover,
    int AccentFilledHover,
    IReadOnlyDictionary<ThemeMode, int> Soft);
