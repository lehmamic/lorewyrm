using System.Text.Json;

namespace DmTool.Application.RulePlugins;

internal static class RollDescriptionReader
{
    public static IReadOnlyList<RollDescriptionResponse> ReadAll(JsonElement descriptions) =>
        [.. descriptions.EnumerateArray().Select(Read)];

    private static RollDescriptionResponse Read(JsonElement description) =>
        new(
            description.GetProperty("id").GetString()!,
            description.GetProperty("type").GetString()!,
            Text(description, "label"),
            Text(description, "dice"),
            Number(description, "modifier"),
            Number(description, "difficulty"),
            Text(description, "stat"),
            Text(description, "damageType"),
            Text(description, "onSuccess"),
            description.GetProperty("text").GetString()!,
            description.TryGetProperty("damage", out var damage) ? ReadAll(damage) : []);

    private static string? Text(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) ? value.GetString() : null;

    private static int? Number(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) ? value.GetInt32() : null;
}
