namespace DmTool.Domain.RulePlugins.Themes;

public sealed record ThemeReference(
    IReadOnlyDictionary<ThemeMode, IReadOnlyDictionary<string, HexColor>> Neutral,
    HexColor AccentContrast,
    IReadOnlyList<string> Tinted,
    IReadOnlyList<string> Status,
    ThemeMix Mix,
    IReadOnlyList<ContrastPair> Pairs);
