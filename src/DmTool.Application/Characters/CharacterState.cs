using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

internal static class CharacterState
{
    private const string Level = "level";

    public static string New(RuleSystemId systemId, int level, string pack)
    {
        var values = new JsonObject();
        using var document = JsonDocument.Parse(pack);
        if (document.RootElement.TryGetProperty("values", out var definitions))
        {
            foreach (var definition in definitions.EnumerateObject())
            {
                if (definition.Value.TryGetProperty("default", out var value))
                {
                    values[definition.Name] = value.GetInt32();
                }
            }
        }

        return new JsonObject
        {
            ["systemId"] = systemId.Value,
            [Level] = level,
            ["values"] = values,
            ["choices"] = new JsonObject(),
            ["entries"] = new JsonArray(),
        }.ToJsonString();
    }

    public static string ForWorkflow(string state, PluginWorkflow workflow)
    {
        var character = JsonNode.Parse(state)!.AsObject();
        if (workflow.Kind == PluginWorkflow.Advance)
        {
            var level = character[Level]?.GetValue<int>() ?? 0;
            KeepChoices(character, workflow.Id, level);
            character[Level] = level + 1;
        }
        else
        {
            ReleaseChoices(character, workflow.Id);
        }

        return character.ToJsonString();
    }

    public static int LevelOf(string? state) =>
        state is null ? 0 : JsonNode.Parse(state)![Level]?.GetValue<int>() ?? 0;

    public static JsonElement Read(string state, RuleSystemId systemId)
    {
        var character = Parse(state);
        var errors = RulePluginSchemas.Errors(RulePluginSchemas.CharacterDraft, character);
        if (errors.Count > 0)
        {
            throw new InvalidInputException($"The character is not valid: {string.Join("; ", errors)}.");
        }

        systemId.EnsureSameSystem(character);
        return character;
    }

    private static string[] ChoiceKeys(JsonObject choices, string workflowId) =>
    [
        .. choices.Select(choice => choice.Key).Where(key => key.StartsWith($"{workflowId}#", StringComparison.Ordinal)),
    ];

    private static void KeepChoices(JsonObject character, string workflowId, int level)
    {
        var choices = character["choices"]!.AsObject();
        foreach (var key in ChoiceKeys(choices, workflowId))
        {
            AddPickedEntries(character, choices[key]!);
            choices.Remove(key, out var selection);
            choices[$"{workflowId}@{level}{key[workflowId.Length..]}"] = selection;
        }
    }

    private static void ReleaseChoices(JsonObject character, string workflowId)
    {
        var choices = character["choices"]!.AsObject();
        foreach (var key in ChoiceKeys(choices, workflowId))
        {
            AddPickedEntries(character, choices[key]!);
            choices.Remove(key);
        }
    }

    private static void AddPickedEntries(JsonObject character, JsonNode selection)
    {
        var entries = character["entries"]!.AsArray();
        foreach (var picked in selection["entries"]?.AsArray() ?? [])
        {
            entries.Add(new JsonObject { ["id"] = picked!.GetValue<string>() });
        }
    }

    private static JsonElement Parse(string state)
    {
        try
        {
            using var document = JsonDocument.Parse(state);
            return document.RootElement.Clone();
        }
        catch (JsonException exception)
        {
            throw new InvalidInputException($"The character is no valid JSON ({exception.Message}).");
        }
    }
}
