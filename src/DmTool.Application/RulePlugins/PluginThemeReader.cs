using System.Text.Json;
using DmTool.Domain.RulePlugins.Themes;

namespace DmTool.Application.RulePlugins;

internal static class PluginThemeReader
{
    private const string ResourceName = "DmTool.Application.RulePlugins.theme-reference.json";

    private static readonly Lazy<ThemeReference> LazyReference = new(LoadReference);

    public static ThemeReference Reference => LazyReference.Value;

    public static IReadOnlyList<string> ContrastErrors(JsonElement pack) =>
        pack.TryGetProperty("theme", out var theme)
            ? [.. ThemeContrast.Check(Read(theme), Reference).Select(violation => violation.ToString())]
            : [];

    public static PluginTheme Read(JsonElement theme)
    {
        var dark = new Dictionary<string, HexColor>(StringComparer.Ordinal);
        var light = new Dictionary<string, HexColor>(StringComparer.Ordinal);
        if (theme.TryGetProperty("tokens", out var tokens))
        {
            foreach (var token in tokens.EnumerateObject())
            {
                dark[token.Name] = Color(token.Value.GetProperty("dark"));
                light[token.Name] = Color(token.Value.GetProperty("light"));
            }
        }

        return new PluginTheme(new Dictionary<ThemeMode, IReadOnlyDictionary<string, HexColor>>
        {
            [ThemeMode.Dark] = dark,
            [ThemeMode.Light] = light,
        });
    }

    private static ThemeReference LoadReference()
    {
        using var stream = typeof(PluginThemeReader).Assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"The theme reference {ResourceName} is not embedded.");
        using var document = JsonDocument.Parse(stream);
        var root = document.RootElement;
        var mix = root.GetProperty("mix");

        return new ThemeReference(
            PerMode(root.GetProperty("neutral"), Colors),
            Color(root.GetProperty("accentContrast")),
            new ThemeMix(
                mix.GetProperty("accentHover").GetInt32(),
                mix.GetProperty("accentFilledHover").GetInt32(),
                PerMode(mix.GetProperty("soft"), value => value.GetInt32()),
                PerMode(mix.GetProperty("surface"), Percents),
                PerMode(mix.GetProperty("onSurface"), value => value.GetInt32()),
                PerMode(mix.GetProperty("borderStrong"), value => value.GetInt32())),
            [.. root.GetProperty("pairs").EnumerateArray().Select(Pair)]);
    }

    private static ContrastPair Pair(JsonElement pair) => new(
        Strings(pair.GetProperty("foregrounds")),
        Strings(pair.GetProperty("backgrounds")),
        pair.GetProperty("minimum").GetDouble(),
        pair.TryGetProperty("onlyWith", out var token) ? token.GetString() : null);

    private static Dictionary<ThemeMode, T> PerMode<T>(JsonElement element, Func<JsonElement, T> read) => new()
    {
        [ThemeMode.Dark] = read(element.GetProperty("dark")),
        [ThemeMode.Light] = read(element.GetProperty("light")),
    };

    private static IReadOnlyDictionary<string, HexColor> Colors(JsonElement element) =>
        element.EnumerateObject().ToDictionary(color => color.Name, color => Color(color.Value), StringComparer.Ordinal);

    private static IReadOnlyDictionary<string, int> Percents(JsonElement element) =>
        element.EnumerateObject().ToDictionary(step => step.Name, step => step.Value.GetInt32(), StringComparer.Ordinal);

    private static string[] Strings(JsonElement element) => [.. element.EnumerateArray().Select(value => value.GetString()!)];

    private static HexColor Color(JsonElement element) => HexColor.Parse(element.GetString()!);
}
