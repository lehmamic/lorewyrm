using System.Text.Json;

namespace DmTool.Application.RulePlugins;

internal static class EncounterDifficultyReader
{
    public static EncounterDifficultyResponse Read(JsonElement result) =>
        new(
            result.GetProperty("rating").GetString()!,
            result.GetProperty("value").GetInt32(),
            result.TryGetProperty("thresholds", out var thresholds)
                ? [.. thresholds.EnumerateObject().Select(threshold => new DifficultyThresholdResponse(threshold.Name, threshold.Value.GetInt32()))]
                : []);
}
