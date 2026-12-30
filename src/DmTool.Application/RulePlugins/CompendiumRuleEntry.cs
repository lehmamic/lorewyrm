using System.Text;
using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.RulePlugins;

internal static class CompendiumRuleEntry
{
    public static JsonElement ToRuleEntry(this EntryReading entry)
    {
        using var stream = new MemoryStream();
        using (var json = new Utf8JsonWriter(stream))
        {
            json.WriteStartObject();
            json.WriteString("id", entry.Id.Value);
            json.WriteString("type", entry.Type);
            json.WritePropertyName("name");
            JsonSerializer.Serialize(json, entry.Name.Texts);
            if (entry.Description is { } description)
            {
                json.WritePropertyName("description");
                JsonSerializer.Serialize(json, description.Texts);
            }

            if (entry.Summary is { } summary)
            {
                json.WritePropertyName("summary");
                JsonSerializer.Serialize(json, summary.Texts);
            }

            if (entry.Tags.Count > 0)
            {
                json.WritePropertyName("tags");
                JsonSerializer.Serialize(json, entry.Tags);
            }

            var rules = entry.Rules;
            WriteRaw(json, "data", rules.Data);
            WriteRaw(json, "choices", rules.Choices);
            WriteRaw(json, "grants", rules.Grants);
            WriteRaw(json, "rolls", rules.Rolls);
            WriteRaw(json, "progression", rules.Progression);
            WriteRaw(json, "prerequisites", rules.Prerequisites);
            WriteRaw(json, "params", rules.Params);
            WriteRaw(json, "capacity", rules.Capacity);
            WriteRaw(json, "contents", rules.Contents);
            WriteRaw(json, "rollTable", rules.RollTable);
            json.WriteEndObject();
        }

        using var document = JsonDocument.Parse(Encoding.UTF8.GetString(stream.ToArray()));
        return document.RootElement.Clone();
    }

    private static void WriteRaw(Utf8JsonWriter json, string property, string? value)
    {
        if (value is not null)
        {
            json.WritePropertyName(property);
            json.WriteRawValue(value);
        }
    }
}
