namespace DmTool.Domain.RulePlugins.Themes;

public sealed record ContrastPair(
    IReadOnlyList<string> Foregrounds,
    IReadOnlyList<string> Backgrounds,
    double Minimum,
    string? OnlyWith);
