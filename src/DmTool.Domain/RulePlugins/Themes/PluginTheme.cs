namespace DmTool.Domain.RulePlugins.Themes;

public sealed record PluginTheme(IReadOnlyDictionary<ThemeMode, IReadOnlyDictionary<string, HexColor>> Tokens)
{
    public HexColor? Find(ThemeMode mode, string token) =>
        Tokens.TryGetValue(mode, out var tokens) && tokens.TryGetValue(token, out var color) ? color : null;

    public bool Has(string token) => Tokens.Values.Any(tokens => tokens.ContainsKey(token));
}
