using System.Text.Json;

namespace DmTool.Application.RulePlugins;

internal sealed record HazardDefinition(IReadOnlyList<string> EntryTypes, string? HitPoints)
{
    public static HazardDefinition? Find(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return document.RootElement.TryGetProperty("hazards", out var hazards)
            ? new HazardDefinition(
                [.. hazards.GetProperty("entryTypes").EnumerateArray().Select(type => type.GetString()!)],
                hazards.TryGetProperty("hitPoints", out var hitPoints) ? hitPoints.GetString() : null)
            : null;
    }

    // The path is DataPath of the plugin API, such as frame.hitPoints.
    public int? ReadHitPoints(JsonElement data, int maximum)
    {
        if (HitPoints is null)
        {
            return null;
        }

        var current = data;
        foreach (var segment in HitPoints.Split('.'))
        {
            if (current.ValueKind == JsonValueKind.Object && current.TryGetProperty(segment, out var property))
            {
                current = property;
            }
            else if (current.ValueKind == JsonValueKind.Array && int.TryParse(segment, out var index)
                     && index < current.GetArrayLength())
            {
                current = current[index];
            }
            else
            {
                return null;
            }
        }

        return current.ValueKind == JsonValueKind.Number && current.TryGetInt32(out var points)
               && points > 0 && points <= maximum
            ? points
            : null;
    }
}
