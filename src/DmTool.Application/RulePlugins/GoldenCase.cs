using System.Text.Json;

namespace DmTool.Application.RulePlugins;

internal sealed record GoldenCase(
    string Name, string Operation, int Seed, string Locale, JsonElement Input, JsonElement? Expected, string? Error)
{
    private const string DefaultLocale = "en";

    public static GoldenCase Read(JsonElement element) =>
        new(
            element.GetProperty("name").GetString()!,
            element.GetProperty("operation").GetString()!,
            unchecked((int)(uint)element.GetProperty("seed").GetDouble()),
            element.TryGetProperty("locale", out var locale) ? locale.GetString()! : DefaultLocale,
            element.GetProperty("input"),
            element.TryGetProperty("expected", out var expected) ? expected : null,
            element.TryGetProperty("error", out var error) ? error.GetString() : null);
}
