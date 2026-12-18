using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;
using DmTool.Domain.Compendium;
using DmTool.Domain.Compendium.Prerequisites;

namespace DmTool.Application.Compendium;

internal static class PrerequisiteJson
{
    public static Prerequisite Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        return Parse(document.RootElement);
    }

    public static Prerequisite Parse(JsonElement element)
    {
        if (element.ValueKind != JsonValueKind.Object)
        {
            throw new InvalidInputException("A prerequisite is an object.");
        }

        if (element.TryGetProperty("all", out var all))
        {
            return new AndPrerequisite([.. all.EnumerateArray().Select(Parse)]);
        }

        if (element.TryGetProperty("any", out var any))
        {
            return new OrPrerequisite([.. any.EnumerateArray().Select(Parse)]);
        }

        if (element.TryGetProperty("not", out var not))
        {
            return new NotPrerequisite(Parse(not));
        }

        if (element.TryGetProperty("has", out var has) && has.GetString() is { } entry && CompendiumEntryId.IsValid(entry))
        {
            return new HasPrerequisite(CompendiumEntryId.From(entry));
        }

        if (element.TryGetProperty("value", out var value) && element.TryGetProperty("min", out var min)
                                                         && value.GetString() is { Length: > 0 } key
                                                         && min.TryGetInt32(out var minimum))
        {
            return new MinPrerequisite(key, minimum);
        }

        throw new InvalidInputException($"Unknown prerequisite: {element.GetRawText()}");
    }

    public static string Serialize(Prerequisite prerequisite) => ToNode(prerequisite).ToJsonString();

    private static JsonNode ToNode(Prerequisite prerequisite) => prerequisite switch
    {
        AndPrerequisite and => new JsonObject { ["all"] = new JsonArray([.. and.Parts.Select(ToNode)]) },
        OrPrerequisite or => new JsonObject { ["any"] = new JsonArray([.. or.Options.Select(ToNode)]) },
        NotPrerequisite not => new JsonObject { ["not"] = ToNode(not.Inner) },
        MinPrerequisite min => new JsonObject { ["value"] = min.Value, ["min"] = min.Min },
        HasPrerequisite has => new JsonObject { ["has"] = has.Entry.Value },
        _ => throw new InvalidOperationException($"Unknown prerequisite {prerequisite.GetType().Name}."),
    };
}
