using System.Security.Cryptography;
using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class EntryRulesHash
{
    public static string Of(EntryView view)
    {
        var (layer, rules) = (view.Layer, view.Rules);
        var languages = new HashSet<string>(
            [layer.OriginalLanguage, .. layer.Name.Texts.Keys, .. view.Completion?.Languages ?? []], StringComparer.Ordinal);
        using var buffer = new MemoryStream();
        using (var writer = new Utf8JsonWriter(buffer))
        {
            writer.WriteStartArray();
            foreach (var part in new[] { rules.Data, rules.Choices, rules.Grants, rules.Rolls, rules.Progression, rules.Prerequisites })
            {
                WritePart(writer, part, languages);
            }

            // Only when set, so that the hashes of all other entries stay
            if (rules.Contents is { } contents)
            {
                WritePart(writer, contents, languages);
            }

            if (rules.RollTable is { } rollTable)
            {
                WritePart(writer, rollTable, languages);
            }

            writer.WriteEndArray();
        }

        return Convert.ToHexStringLower(SHA256.HashData(buffer.ToArray()));
    }

    private static void WritePart(Utf8JsonWriter writer, string? json, IReadOnlySet<string> languages)
    {
        if (json is null)
        {
            writer.WriteNullValue();
            return;
        }

        using var document = JsonDocument.Parse(json);
        Write(writer, document.RootElement, languages);
    }

    private static void Write(Utf8JsonWriter writer, JsonElement element, IReadOnlySet<string> languages)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.Object when IsLabel(element, languages):
                writer.WriteNullValue();
                break;
            case JsonValueKind.Object:
                writer.WriteStartObject();
                foreach (var property in element.EnumerateObject()
                    .Where(property => !IsLabel(property.Value, languages))
                    .OrderBy(property => property.Name, StringComparer.Ordinal))
                {
                    writer.WritePropertyName(property.Name);
                    Write(writer, property.Value, languages);
                }

                writer.WriteEndObject();
                break;
            case JsonValueKind.Array:
                writer.WriteStartArray();
                foreach (var item in element.EnumerateArray())
                {
                    Write(writer, item, languages);
                }

                writer.WriteEndArray();
                break;
            default:
                element.WriteTo(writer);
                break;
        }
    }

    private static bool IsLabel(JsonElement element, IReadOnlySet<string> languages) =>
        element.ValueKind == JsonValueKind.Object
        && element.EnumerateObject().Any()
        && element.EnumerateObject().All(property =>
            languages.Contains(property.Name) && property.Value.ValueKind == JsonValueKind.String);
}
