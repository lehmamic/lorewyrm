namespace DmTool.Domain.RulePlugins.Themes;

public sealed record ThemeMix(
    int Tint,
    int Muted,
    int Status,
    int AccentHover,
    int AccentFilledHover,
    IReadOnlyDictionary<ThemeMode, int> Soft);
