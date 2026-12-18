using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Statblocks;

internal sealed class StatblockDefinition
{
    private readonly Dictionary<string, StatblockField> _fields;

    private StatblockDefinition(IReadOnlyList<string> entryTypes, IReadOnlyList<StatblockField> fields)
    {
        EntryTypes = entryTypes;
        _fields = fields.ToDictionary(field => field.Id, StringComparer.Ordinal);
    }

    public IReadOnlyList<string> EntryTypes { get; }

    public static StatblockDefinition? Find(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return document.RootElement.TryGetProperty("statblock", out var statblock)
            ? new StatblockDefinition(
                [.. statblock.GetProperty("entryTypes").EnumerateArray().Select(type => type.GetString()!)],
                [.. statblock.GetProperty("fields").EnumerateArray().SelectMany(StatblockField.Read)])
            : null;
    }

    public string DefaultData()
    {
        var data = new JsonObject();
        foreach (var field in _fields.Values)
        {
            if (field.DefaultValue() is { } value)
            {
                data[field.Id] = value;
            }
        }

        return data.ToJsonString();
    }

    public void EnsureValid(JsonElement data)
    {
        var errors = data.EnumerateObject().Select(value =>
            _fields.TryGetValue(value.Name, out var field)
                ? field.Problem(value.Value)
                : $"the field '{value.Name}' is not known").OfType<string>().ToArray();

        if (errors.Length > 0)
        {
            throw new InvalidInputException($"The stat block is not valid: {string.Join("; ", errors)}.");
        }
    }
}
