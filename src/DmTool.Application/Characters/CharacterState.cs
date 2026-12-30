using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

internal static class CharacterState
{
    private const string Level = "level";
    private const string Choices = "choices";
    private const string Entries = "entries";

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
            [Choices] = new JsonObject(),
            [Entries] = new JsonArray(),
        }.ToJsonString();
    }

    public static string ForWorkflow(string state, PluginWorkflow workflow)
    {
        var character = JsonNode.Parse(state)!.AsObject();
        if (workflow.Kind == PluginWorkflow.Advance)
        {
            var level = character[Level]?.GetValue<int>() ?? 0;
            KeepChoices(character, workflow, level);
            character[Level] = level + 1;
        }
        else
        {
            ReleaseChoices(character, workflow);
        }

        return character.ToJsonString();
    }

    public static string KeptOf(string finished, PluginWorkflow workflow)
    {
        var choices = JsonNode.Parse(finished)![Choices]!.AsObject();
        if (workflow.Kind == PluginWorkflow.Advance)
        {
            foreach (var key in ChoiceKeys(choices, workflow.Id))
            {
                choices.Remove(key);
            }
        }

        // The entries the workflow starts with, so earlier picks of its own choices count as kept entries
        var entries = JsonNode.Parse(ForWorkflow(finished, workflow))![Entries]!.AsArray();

        return new JsonObject
        {
            [Choices] = choices.DeepClone(),
            [Entries] = new JsonArray([.. entries.Select(entry => entry!["id"]!.DeepClone())]),
        }.ToJsonString();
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

    public static void EnsureFitsWorkflow(
        JsonElement state, string draft, string? finished, PluginWorkflow workflow)
    {
        var sent = JsonObject.Create(state)!;
        if (sent.ContainsKey(CharacterPlay.Property))
        {
            throw new InvalidInputException("Play values are not part of the choices of a character.");
        }

        if (sent.ContainsKey(CharacterAdditions.Property))
        {
            throw new InvalidInputException("Additions are not part of the choices of a character.");
        }

        if (!JsonNode.DeepEquals(sent[Level], JsonNode.Parse(draft)![Level]))
        {
            throw new InvalidInputException("The level of a character changes only with its workflow.");
        }

        if (workflow.Kind != PluginWorkflow.Advance || finished is null)
        {
            return;
        }

        var start = JsonNode.Parse(ForWorkflow(finished, workflow))!.AsObject();
        var choices = sent[Choices]!.AsObject();
        if (start[Choices]!.AsObject().Any(choice =>
                choices.TryGetPropertyValue(choice.Key, out var selection)
                && !JsonNode.DeepEquals(choice.Value, selection)))
        {
            throw new InvalidInputException("Earlier choices of a character do not change in this workflow.");
        }

        // Purchases change where there is a shop, CharacterStepCheck judges them when the workflow is finished
        var entries = sent[Entries]!.AsArray();
        if (start[Entries]!.AsArray()
            .Where(entry => (string?)entry!["as"] != CharacterShop.PurchasedRole)
            .Any(entry => !entries.Any(kept => JsonNode.DeepEquals(entry, kept))))
        {
            throw new InvalidInputException("Earlier options of a character stay in this workflow.");
        }
    }

    private static string[] ChoiceKeys(JsonObject choices, string workflowId) =>
    [
        .. choices.Select(choice => choice.Key).Where(key => key.StartsWith($"{workflowId}#", StringComparison.Ordinal)),
    ];

    private static void KeepChoices(JsonObject character, PluginWorkflow workflow, int level)
    {
        var choices = character[Choices]!.AsObject();
        foreach (var key in ChoiceKeys(choices, workflow.Id))
        {
            AddPickedEntries(character, choices[key]!, skipsOwned: key == $"{workflow.Id}#{workflow.LevelChoice}");
            choices.Remove(key, out var selection);
            choices[$"{workflow.Id}@{level}{key[workflow.Id.Length..]}"] = selection;
        }
    }

    private static void ReleaseChoices(JsonObject character, PluginWorkflow workflow)
    {
        var choices = character[Choices]!.AsObject();
        foreach (var key in ChoiceKeys(choices, workflow.Id))
        {
            AddPickedEntries(character, choices[key]!, skipsOwned: key == $"{workflow.Id}#{workflow.LevelChoice}");
            choices.Remove(key);
        }
    }

    private static void AddPickedEntries(JsonObject character, JsonNode selection, bool skipsOwned)
    {
        var entries = character[Entries]!.AsArray();
        foreach (var picked in selection["entries"]?.AsArray() ?? [])
        {
            var id = picked!.GetValue<string>();
            if (!skipsOwned || entries.All(entry => (string?)entry!["id"] != id))
            {
                entries.Add(new JsonObject { ["id"] = id });
            }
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
