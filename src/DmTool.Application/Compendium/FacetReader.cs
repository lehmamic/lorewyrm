using System.Text.Json;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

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
                        : [],
                    ContentPackJson.Optional(element, "entryType")?.GetString())),
            ]
            : [];

    public static FacetValues ReadValues(CompendiumEntryId id, string? data, IEnumerable<FacetDefinition> definitions)
    {
        var declared = definitions.Where(definition => definition.Type == id.Type).ToArray();
        if (data is null || declared.Length == 0)
        {
            return FacetValues.None;
        }

        using var document = JsonDocument.Parse(data);
        var facets = new List<EntryFacet>();
        var unreadable = new List<string>();
        foreach (var definition in declared)
        {
            var key = definition.Key;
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
                    if (definition.EntryType is not { } entryType)
                    {
                        facets.Add(new EntryFacet(key, scalar));
                    }
                    else if (item.ValueKind == JsonValueKind.String && EntryIdOf(id.SystemId, entryType, scalar) is { } named)
                    {
                        facets.Add(new EntryFacet(key, named));
                    }
                    else
                    {
                        unreadable.Add(key);
                    }
                }
            }
        }

        return new FacetValues([.. facets.Distinct()], unreadable);
    }

    private static string? EntryIdOf(RuleSystemId system, string type, string value)
    {
        var prefix = $"{system.Value}:{type}:";
        var id = value.Contains(':', StringComparison.Ordinal) ? value : prefix + value;
        return id.StartsWith(prefix, StringComparison.Ordinal) && CompendiumEntryId.IsValid(id) ? id : null;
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
