using System.Globalization;
using System.Text.Json;

namespace DmTool.Application.Compendium;

public static class EntrySortValues
{
    public static IReadOnlyDictionary<string, double> Read(string? data, IReadOnlyList<string> paths)
    {
        if (paths.Count == 0)
        {
            return new Dictionary<string, double>();
        }

        using var document = JsonDocument.Parse(data ?? "{}");
        return paths.Distinct(StringComparer.Ordinal)
            .ToDictionary(path => path, path => NumberAt(document.RootElement, path.Split('.')), StringComparer.Ordinal);
    }

    // An entry without a number comes after the others.
    private static double NumberAt(JsonElement data, string[] path)
    {
        var node = data;
        foreach (var key in path)
        {
            if (node.ValueKind == JsonValueKind.Object && node.TryGetProperty(key, out var property))
            {
                node = property;
            }
            else if (node.ValueKind == JsonValueKind.Array
                     && int.TryParse(key, NumberStyles.None, CultureInfo.InvariantCulture, out var index)
                     && index < node.GetArrayLength())
            {
                node = node[index];
            }
            else
            {
                return double.PositiveInfinity;
            }
        }

        return node.ValueKind == JsonValueKind.Number ? node.GetDouble() : double.PositiveInfinity;
    }
}
