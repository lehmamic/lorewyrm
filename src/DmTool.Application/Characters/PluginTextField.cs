using System.Text.Json;

namespace DmTool.Application.Characters;

internal sealed record PluginTextField(string Id, string? Section, int MaxLength, IReadOnlySet<string>? Options)
{
    public const int DefaultMaxLength = 20_000;

    public static PluginTextField Read(JsonElement field) =>
        new(
            field.GetProperty("id").GetString()!,
            field.TryGetProperty("section", out var section) ? section.GetString() : null,
            field.TryGetProperty("maxLength", out var maxLength) ? maxLength.GetInt32() : DefaultMaxLength,
            field.TryGetProperty("options", out var options)
                ? options.EnumerateArray()
                    .Select(option => option.GetProperty("id").GetString()!)
                    .ToHashSet(StringComparer.Ordinal)
                : null);
}
