namespace DmTool.Domain.RulePlugins.Themes;

public sealed record ThemeReference(
    IReadOnlyDictionary<ThemeMode, IReadOnlyDictionary<string, HexColor>> Neutral,
    HexColor AccentContrast,
    ThemeMix Mix,
    IReadOnlyList<ContrastPair> Pairs);
