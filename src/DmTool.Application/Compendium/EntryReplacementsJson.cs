using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class EntryReplacementsJson
{
    private static readonly JsonWriterOptions WriterOptions = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    public static string InJson(this EntryReplacements replacements, string json)
    {
        if (replacements.IsEmpty)
        {
            return json;
        }

        using var document = JsonDocument.Parse(json);
        using var buffer = new MemoryStream();
        bool changed;
        using (var writer = new Utf8JsonWriter(buffer, WriterOptions))
        {
            changed = Write(replacements, writer, document.RootElement);
        }

        return changed ? Encoding.UTF8.GetString(buffer.ToArray()) : json;
    }

    public static string InSentJson(this EntryReplacements replacements, string json)
    {
        try
        {
            return replacements.InJson(json);
        }
        catch (JsonException)
        {
            return json;
        }
    }

    public static JsonElement InJson(this EntryReplacements replacements, JsonElement value)
    {
        if (replacements.IsEmpty)
        {
            return value;
        }

        var json = value.GetRawText();
        var replaced = replacements.InJson(json);
        if (replaced == json)
        {
            return value;
        }

        using var document = JsonDocument.Parse(replaced);
        return document.RootElement.Clone();
    }

    public static EntryRules InJson(this EntryReplacements replacements, EntryRules rules)
    {
        return replacements.IsEmpty
            ? rules
            : new EntryRules(
                In(rules.Data),
                In(rules.Choices),
                In(rules.Grants),
                In(rules.Rolls),
                In(rules.Progression),
                In(rules.Prerequisites),
                In(rules.Params),
                In(rules.Capacity),
                In(rules.Contents),
                In(rules.RollTable));

        string? In(string? json) => json is null ? null : replacements.InJson(json);
    }

    public static CompendiumEntry InEntry(this EntryReplacements replacements, CompendiumEntry entry) =>
        replacements.IsEmpty
            ? entry
            : new CompendiumEntry(
                entry.Id, [.. entry.Layers.Select(layer => layer with { Rules = replacements.InJson(layer.Rules) })]);

    private static bool Write(EntryReplacements replacements, Utf8JsonWriter writer, JsonElement element)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.Object:
                return WriteObject(replacements, writer, element);
            case JsonValueKind.Array:
                return WriteArray(replacements, writer, element);
            case JsonValueKind.String:
                var text = element.GetString()!;
                var replaced = InText(replacements, text);
                writer.WriteStringValue(replaced);
                return replaced != text;
            default:
                element.WriteTo(writer);
                return false;
        }
    }

    private static bool WriteObject(EntryReplacements replacements, Utf8JsonWriter writer, JsonElement element)
    {
        var changed = false;
        var names = element.EnumerateObject().Select(property => property.Name).ToHashSet(StringComparer.Ordinal);
        var renamed = new HashSet<string>(StringComparer.Ordinal);
        writer.WriteStartObject();
        foreach (var property in element.EnumerateObject())
        {
            var name = replacements.InId(property.Name);
            if (name != property.Name)
            {
                changed = true;
                if (names.Contains(name) || !renamed.Add(name))
                {
                    continue;
                }
            }

            writer.WritePropertyName(name);
            changed |= Write(replacements, writer, property.Value);
        }

        writer.WriteEndObject();
        return changed;
    }

    private static bool WriteArray(EntryReplacements replacements, Utf8JsonWriter writer, JsonElement element)
    {
        var changed = false;
        var written = new Dictionary<string, string>(StringComparer.Ordinal);
        writer.WriteStartArray();
        foreach (var item in element.EnumerateArray())
        {
            if (item.ValueKind == JsonValueKind.String)
            {
                var original = item.GetString()!;
                var replaced = InText(replacements, original);
                if (written.TryGetValue(replaced, out var first) && first != original)
                {
                    changed = true;
                    continue;
                }

                written.TryAdd(replaced, original);
            }

            changed |= Write(replacements, writer, item);
        }

        writer.WriteEndArray();
        return changed;
    }

    private static string InText(EntryReplacements replacements, string text) =>
        replacements.InId(text) is var renamed && renamed != text ? renamed : replacements.InMarkdown(text);
}
