namespace DmTool.Domain.RulePlugins.Themes;

public sealed record ThemeMix(
    int AccentHover,
    int AccentFilledHover,
    IReadOnlyDictionary<ThemeMode, int> Soft,
    IReadOnlyDictionary<ThemeMode, IReadOnlyDictionary<string, int>> Surface,
    IReadOnlyDictionary<ThemeMode, int> OnSurface,
    IReadOnlyDictionary<ThemeMode, int> BorderStrong);
