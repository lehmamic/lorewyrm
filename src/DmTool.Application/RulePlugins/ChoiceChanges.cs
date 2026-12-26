using System.Text.Json;
using DmTool.Application.Characters;

namespace DmTool.Application.RulePlugins;

internal static class ChoiceChanges
{
    public static IReadOnlyList<ChoiceChange> Of(JsonElement choice)
    {
        if (choice.TryGetProperty("changes", out var changes))
        {
            return
            [
                .. changes.EnumerateArray().Select(change => new ChoiceChange(
                    change.GetProperty("at").GetString()!,
                    change.TryGetProperty("count", out var count) ? count.GetInt32() : null,
                    change.TryGetProperty("feature", out var feature) ? feature.GetString() : null)),
            ];
        }

        return choice.TryGetProperty("changeAt", out var changeAt)
            ? [.. changeAt.EnumerateArray().Select(at => new ChoiceChange(at.GetString()!, null, null))]
            : [];
    }

    public static bool IsAtRest(JsonElement choice, string pack)
    {
        using var document = JsonDocument.Parse(pack);
        var advances = document.RootElement.TryGetProperty("workflows", out var workflows)
            ? workflows.EnumerateArray()
                .Where(workflow => workflow.TryGetProperty("kind", out var kind) && kind.GetString() == PluginWorkflow.Advance)
                .Select(workflow => workflow.GetProperty("id").GetString()!)
                .ToHashSet(StringComparer.Ordinal)
            : [];

        return Of(choice).Any(change => !advances.Contains(change.At));
    }

    public static IEnumerable<string> Conflicts(JsonElement data)
    {
        if (data.ValueKind == JsonValueKind.Array)
        {
            return data.EnumerateArray().SelectMany(Conflicts);
        }

        if (data.ValueKind != JsonValueKind.Object)
        {
            return [];
        }

        var nested = data.EnumerateObject().SelectMany(property => Conflicts(property.Value));

        return data.TryGetProperty("type", out var type)
               && type.ValueKind == JsonValueKind.String
               && type.GetString() == "pick"
               && data.TryGetProperty("id", out var id)
               && data.TryGetProperty("changeAt", out _)
               && data.TryGetProperty("changes", out _)
            ? nested.Prepend($"choice '{id}' has changes and changeAt, use only changes")
            : nested;
    }
}
