using System.Text.Json;
using System.Text.Json.Nodes;

namespace DmTool.Application.Statblocks;

internal sealed record StatblockField(
    string Id, string Widget, int? Min, int? Max, JsonElement? Default, IReadOnlySet<string> Options)
{
    private const string Marks = "marks";

    public static IEnumerable<StatblockField> Read(JsonElement field)
    {
        var options = field.TryGetProperty("options", out var list)
            ? list.EnumerateArray().Select(option => option.GetProperty("id").GetString()!).ToHashSet(StringComparer.Ordinal)
            : [];

        yield return new StatblockField(
            field.GetProperty("id").GetString()!,
            field.GetProperty("widget").GetString()!,
            Integer(field, "min"),
            Integer(field, "max"),
            field.TryGetProperty("default", out var value) ? value.Clone() : null,
            options);

        if (field.TryGetProperty(Marks, out var marks))
        {
            yield return new StatblockField(marks.GetProperty("id").GetString()!, Marks, null, null, null, options);
        }
    }

    public JsonNode? DefaultValue() =>
        (Default, Widget) switch
        {
            (null, _) => null,
            ({ } value, "scores") => new JsonObject(Options.Select(option =>
                KeyValuePair.Create<string, JsonNode?>(option, new JsonObject { ["score"] = value.GetInt32() }))),
            ({ } value, _) => JsonNode.Parse(value.GetRawText()),
        };

    public string? Problem(JsonElement value) =>
        Widget switch
        {
            "number" => NumberProblem(value),
            "select" => value.ValueKind == JsonValueKind.String
                ? OptionProblem(value.GetString()!)
                : Expected("an option"),
            "scores" => value.ValueKind == JsonValueKind.Object
                ? value.EnumerateObject()
                    .Select(score => OptionProblem(score.Name) ?? NumberProblem(Property(score.Value, "score")))
                    .FirstOrDefault(problem => problem is not null)
                : Expected("scores"),
            "rows" => ListProblem(value, row => row.ValueKind == JsonValueKind.Object ? Property(row, "id") : default, row => NumberProblem(Property(row, "bonus"))),
            Marks => ListProblem(value, mark => mark, _ => null),
            _ => value.ValueKind == JsonValueKind.String ? null : Expected("a text"),
        };

    private static int? Integer(JsonElement field, string name) =>
        field.TryGetProperty(name, out var value) ? value.GetInt32() : null;

    private static JsonElement Property(JsonElement value, string name) =>
        value.ValueKind == JsonValueKind.Object && value.TryGetProperty(name, out var property) ? property : default;

    private string? ListProblem(JsonElement value, Func<JsonElement, JsonElement> idOf, Func<JsonElement, string?> problemOf)
    {
        if (value.ValueKind != JsonValueKind.Array)
        {
            return Expected("a list");
        }

        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var item in value.EnumerateArray())
        {
            var id = idOf(item);
            if (id.ValueKind != JsonValueKind.String)
            {
                return Expected("a list of options");
            }

            var problem = OptionProblem(id.GetString()!) ?? problemOf(item);
            if (problem is not null)
            {
                return problem;
            }

            if (!seen.Add(id.GetString()!))
            {
                return $"the field '{Id}' has '{id.GetString()}' twice";
            }
        }

        return null;
    }

    private string? NumberProblem(JsonElement value)
    {
        if (value.ValueKind != JsonValueKind.Number || !value.TryGetInt32(out var number))
        {
            return Expected("a whole number");
        }

        return number < Min || number > Max ? $"the field '{Id}' must be between {Min} and {Max}" : null;
    }

    private string? OptionProblem(string option) =>
        Options.Contains(option) ? null : $"the field '{Id}' has no option '{option}'";

    private string Expected(string what) => $"the field '{Id}' must be {what}";
}
