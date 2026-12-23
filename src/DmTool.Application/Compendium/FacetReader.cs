using System.Text.Json;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class FacetReader
{
    public static IReadOnlyList<FacetDefinition> ReadDefinitions(JsonElement declaring) =>
        ContentPackJson.Optional(declaring, "facets") is { } list
            ?
            [
                .. list.EnumerateArray().Select(element => new FacetDefinition(
                    ContentPackJson.String(element, "type"),
                    ContentPackJson.String(element, "key"),
                    ContentPackJson.Text(element.GetProperty("label")),
                    ContentPackJson.Optional(element, "values") is { } values
                        ? [.. values.EnumerateObject().Select(value => new FacetValueLabel(value.Name, ContentPackJson.Text(value.Value)))]
                        : [])),
            ]
            : [];

    public static FacetValues ReadValues(string type, string? data, IEnumerable<FacetDefinition> definitions)
    {
        var keys = definitions.Where(definition => definition.Type == type).Select(definition => definition.Key).ToArray();
        if (data is null || keys.Length == 0)
        {
            return FacetValues.None;
        }

        using var document = JsonDocument.Parse(data);
        var facets = new List<EntryFacet>();
        var unreadable = new List<string>();
        foreach (var key in keys)
        {
            if (ContentPackJson.Optional(document.RootElement, key) is not { } value)
            {
                continue;
            }

            foreach (var item in value.ValueKind == JsonValueKind.Array ? value.EnumerateArray().ToArray() : [value])
            {
                if (item.ValueKind is JsonValueKind.Null)
                {
                    continue;
                }

                if (Scalar(item) is not { } scalar)
                {
                    unreadable.Add(key);
                }
                else if (!string.IsNullOrWhiteSpace(scalar))
                {
                    facets.Add(new EntryFacet(key, scalar));
                }
            }
        }

        return new FacetValues([.. facets.Distinct()], unreadable);
    }

    private static string? Scalar(JsonElement value) =>
        value.ValueKind switch
        {
            JsonValueKind.String => value.GetString(),
            JsonValueKind.Number => value.GetRawText(),
            JsonValueKind.True => "true",
            JsonValueKind.False => "false",
            _ => null,
        };
}
