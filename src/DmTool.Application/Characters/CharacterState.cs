using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Characters;

internal static class CharacterState
{
    private const string Level = "level";

    public static string New(Campaign campaign, string pack)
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
            ["systemId"] = campaign.RuleSystemId.Value,
            [Level] = campaign.StartLevel,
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

    public static JsonElement Read(string state, Campaign campaign)
    {
        var character = Parse(state);
        var errors = RulePluginSchemas.Errors(RulePluginSchemas.CharacterDraft, character);
        if (errors.Count > 0)
        {
            throw new DomainException($"The character is not valid: {string.Join("; ", errors)}.");
        }

        campaign.EnsureSameSystem(character);
        return character;
    }

    public static RulePlugin Require(this RulePlugin? plugin, Campaign campaign) =>
        plugin ?? throw new DomainException(
            $"No rule plugin for {campaign.RuleSystemId} (major version {campaign.RuleSystemMajor}) is installed.");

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
            throw new DomainException($"The character is no valid JSON ({exception.Message}).");
        }
    }
}
