using System.Text.Json;
using DmTool.Application.Characters;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class ChoiceFilters
{
    public static IReadOnlyList<PluginEntryFilter> Of(EntryRules rules) =>
    [
        .. new[] { rules.Data, rules.Choices, rules.Grants, rules.Progression }
            .OfType<string>()
            .SelectMany(json =>
            {
                using var document = JsonDocument.Parse(json);
                return In(document.RootElement).ToArray();
            }),
    ];

    public static IEnumerable<PluginEntryFilter> OfWorkflows(JsonElement pluginPack) =>
        pluginPack.TryGetProperty("workflows", out var workflows)
            ? In(workflows).Concat(workflows.EnumerateArray()
                .SelectMany(workflow => workflow.GetProperty("steps").EnumerateArray())
                .SelectMany(step => FilterAt(step, "entries")))
            : [];

    public static IEnumerable<PluginEntryFilter> In(JsonElement element) =>
        element.ValueKind switch
        {
            JsonValueKind.Array => element.EnumerateArray().SelectMany(In),
            JsonValueKind.Object => (IsPick(element) ? FilterAt(element, "from") : [])
                .Concat(element.EnumerateObject().SelectMany(property => In(property.Value))),
            _ => [],
        };

    private static bool IsPick(JsonElement element) =>
        element.TryGetProperty("type", out var type) && type.ValueKind == JsonValueKind.String && type.ValueEquals("pick");

    // The data of an entry is free, so what looks like a filter there may be none
    private static IEnumerable<PluginEntryFilter> FilterAt(JsonElement element, string property) =>
        element.TryGetProperty(property, out var filter)
        && filter.ValueKind == JsonValueKind.Object
        && filter.EnumerateObject().All(condition =>
            condition.Value.ValueKind == JsonValueKind.Array
            && condition.Value.EnumerateArray().All(value => value.ValueKind == JsonValueKind.String))
            ? [PluginEntryFilter.Parse(filter)]
            : [];
}
