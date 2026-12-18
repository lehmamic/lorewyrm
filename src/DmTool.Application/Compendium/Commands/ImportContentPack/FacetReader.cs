using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal static class FacetReader
{
    public static IReadOnlyList<FacetDefinition> ReadDefinitions(JsonElement manifest, List<string> problems)
    {
        if (ContentPackJson.Optional(manifest, "facets") is not { } list)
        {
            return [];
        }

        var facets = list.EnumerateArray()
            .Select(element => new FacetDefinition(
                ContentPackJson.String(element, "type"),
                ContentPackJson.String(element, "key"),
                ContentPackJson.Text(element.GetProperty("label")),
                ContentPackJson.Optional(element, "values") is { } values
                    ? [.. values.EnumerateObject().Select(value => new FacetValueLabel(value.Name, ContentPackJson.Text(value.Value)))]
                    : []))
            .ToArray();

        problems.AddRange(facets
            .GroupBy(facet => (facet.Type, facet.Key))
            .Where(group => group.Count() > 1)
            .Select(group => $"the facet {group.Key.Type}.{group.Key.Key} is declared twice"));
        return facets;
    }

    public static IReadOnlyList<EntryFacet> ReadValues(
        string id, string type, JsonElement element, IReadOnlyList<FacetDefinition> definitions, List<string> problems)
    {
        if (ContentPackJson.Optional(element, "data") is not { } data)
        {
            return [];
        }

        var facets = new List<EntryFacet>();
        foreach (var definition in definitions.Where(definition => definition.Type == type))
        {
            if (ContentPackJson.Optional(data, definition.Key) is not { } value)
            {
                continue;
            }

            var items = value.ValueKind == JsonValueKind.Array ? value.EnumerateArray().ToArray() : [value];
            foreach (var item in items)
            {
                if (item.ValueKind is JsonValueKind.Null || (Scalar(item) is { } text && string.IsNullOrWhiteSpace(text)))
                {
                    continue;
                }

                if (Scalar(item) is { } scalar)
                {
                    facets.Add(new EntryFacet(definition.Key, scalar));
                }
                else
                {
                    problems.Add($"{id}: data.{definition.Key} is a facet and must be text, a number, a boolean or a list of them");
                }
            }
        }

        return [.. facets.Distinct()];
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
