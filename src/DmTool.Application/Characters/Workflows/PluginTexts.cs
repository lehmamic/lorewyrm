using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters.Workflows;

internal static class PluginTexts
{
    public static string? In(JsonElement? text, string locale)
    {
        if (text is not { ValueKind: JsonValueKind.Object } texts)
        {
            return null;
        }

        if (texts.TryGetProperty(locale, out var wanted) || texts.TryGetProperty(LocalizedText.Fallback, out wanted))
        {
            return wanted.GetString();
        }

        return texts.EnumerateObject().Select(one => one.Value.GetString()).FirstOrDefault();
    }

    public static string? Of(JsonElement owner, string property, string locale) => In(Field(owner, property), locale);

    public static string? DefinedLabel(JsonElement pack, string key, string locale) =>
        In(Field(Field(Field(pack, "values"), key), "label"), locale);

    public static string? ValueLabel(JsonElement pack, string key, string locale) =>
        DefinedLabel(pack, key, locale)
        ?? Items(Field(pack, "sheet"), "sections")
            .SelectMany(section => Items(section, "fields"))
            .Where(field => String(field, "bind") is { } bind && (bind == $"values.{key}" || bind == $"resources.{key}"))
            .Select(field => Of(field, "label", locale))
            .FirstOrDefault(label => label is not null);

    public static IReadOnlyList<string> All(JsonElement owner, string property) =>
        Field(owner, property) is { ValueKind: JsonValueKind.Object } texts
            ? [.. texts.EnumerateObject().Select(one => one.Value.GetString()!)]
            : [];

    public static JsonElement? Field(JsonElement? owner, string property) =>
        owner is { ValueKind: JsonValueKind.Object } found && found.TryGetProperty(property, out var value) ? value : null;

    public static JsonElement? At(JsonElement data, string path) =>
        path.Split('.').Aggregate((JsonElement?)data, Field);

    public static IEnumerable<JsonElement> Items(JsonElement? owner, string property) =>
        Field(owner, property) is { ValueKind: JsonValueKind.Array } items
            ? items.EnumerateArray()
            : Enumerable.Empty<JsonElement>();

    public static string? String(JsonElement? owner, string property) => Field(owner, property)?.GetString();

    public static bool Flag(JsonElement? owner, string property) => Field(owner, property) is { ValueKind: JsonValueKind.True };

    public static int? Number(JsonElement? owner, string property) => Field(owner, property)?.GetInt32();

    public static Dictionary<string, int> Numbers(JsonElement? owner, string property) =>
        Field(owner, property) is { ValueKind: JsonValueKind.Object } numbers
            ? numbers.EnumerateObject().ToDictionary(part => part.Name, part => part.Value.GetInt32(), StringComparer.Ordinal)
            : new Dictionary<string, int>(StringComparer.Ordinal);

    public static List<string> Strings(JsonElement? owner, string property) =>
        [.. Items(owner, property).Select(item => item.GetString()!)];
}
