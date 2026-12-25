using System.Text.Json;

namespace DmTool.Application.Characters;

internal sealed record PluginEntryFilter(
    IReadOnlyList<string>? Types,
    IReadOnlyList<string>? Tags,
    IReadOnlyList<string>? AnyTags,
    IReadOnlyList<string>? Ids,
    IReadOnlyList<string>? ExceptIds)
{
    public static PluginEntryFilter Parse(JsonElement filter) =>
        new(
            ListOf(filter, "types"),
            ListOf(filter, "tags"),
            ListOf(filter, "anyTags"),
            ListOf(filter, "ids"),
            ListOf(filter, "exceptIds"));

    public bool Matches(string id, string type, IReadOnlyCollection<string> tags) =>
        Types?.Contains(type) != false
        && Tags?.All(tags.Contains) != false
        && AnyTags?.Any(tags.Contains) != false
        && Ids?.Contains(id) != false
        && ExceptIds?.Contains(id) != true;

    private static string[]? ListOf(JsonElement filter, string property) =>
        filter.TryGetProperty(property, out var list)
            ? [.. list.EnumerateArray().Select(value => value.GetString()!)]
            : null;
}
