using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Application.Tests.Migrations;

internal sealed class MigratingRuleEngine : IRuleEngine
{
    public HashSet<string> Hooks { get; } = new(StringComparer.Ordinal)
    {
        PluginOperation.Migrate, PluginOperation.MigrateStatblock,
    };

    public List<string> Calls { get; } = [];

    public List<(string Operation, JsonElement Input)> Inputs { get; } = [];

    public JsonObject? Stats { get; set; }

    public string? StatsAskFor { get; set; }

    public bool ReturnsAdditions { get; set; }

    public string? AsksFor { get; set; }

    public string? FailsOn { get; set; }

    public bool FailsAlways { get; set; }

    public string? FailsFor { get; set; }

    public string Reason { get; set; } = "It is broken.";

    public bool DropsPlay { get; set; }

    public bool DropsStartLevel { get; set; }

    public Action<JsonObject>? ChangesPlay { get; set; }

    public Action? BeforeMigrate { get; set; }

    public JsonElement? Found { get; private set; }

    public Task WarmUpAsync(IEnumerable<RulePluginScript> plugins, CancellationToken cancellationToken) =>
        Task.CompletedTask;

    public Task<bool> HasHookAsync(RulePluginScript plugin, string operation, CancellationToken cancellationToken) =>
        Task.FromResult(Hooks.Contains(operation));

    public Task<JsonElement> InvokeAsync(
        RulePluginScript plugin,
        IRuleEntrySource entries,
        string operation,
        JsonElement input,
        int seed,
        string locale,
        CancellationToken cancellationToken)
    {
        Calls.Add(operation);
        Inputs.Add((operation, input));
        if (FailsAlways || operation == FailsOn
            || (FailsFor is { } marker && input.GetRawText().Contains(marker, StringComparison.Ordinal)))
        {
            if (AsksFor is { } id)
            {
                entries.Find(id);
            }

            throw new RuleEngineException(RuleEngineFailure.ScriptError, plugin, operation, Reason);
        }

        return Task.FromResult(JsonSerializer.SerializeToElement(operation switch
        {
            PluginOperation.Migrate => Migrate(entries, input),
            PluginOperation.MigrateStatblock => MigrateStatblock(entries, input),
            PluginOperation.DeriveStats => DeriveStats(entries),
            _ => new JsonArray(),
        }));
    }

    private JsonNode DeriveStats(IRuleEntrySource entries)
    {
        if (StatsAskFor is { } id)
        {
            entries.Find(id);
        }

        return Stats?.DeepClone() ?? new JsonObject { ["values"] = new JsonObject() };
    }

    private JsonNode Migrate(IRuleEntrySource entries, JsonElement input)
    {
        BeforeMigrate?.Invoke();
        if (AsksFor is { } id)
        {
            entries.Find(id);
        }

        var character = JsonNode.Parse(input.GetProperty("character").GetRawText())!.AsObject();
        character["data"] = new JsonObject { ["from"] = input.GetProperty("fromVersion").GetString() };
        if (character["play"] is JsonObject play)
        {
            ChangesPlay?.Invoke(play);
        }

        if (DropsPlay)
        {
            character.Remove("play");
        }

        if (DropsStartLevel)
        {
            character.Remove("startLevel");
        }

        if (ReturnsAdditions)
        {
            character["additions"] = new JsonArray(new JsonObject { ["id"] = "dnd-2024:tongue:invented" });
        }

        return character;
    }

    private JsonObject MigrateStatblock(IRuleEntrySource entries, JsonElement input)
    {
        if (AsksFor is { } id)
        {
            Found = entries.Find(id);
        }

        var data = JsonNode.Parse(input.GetProperty("data").GetRawText())!.AsObject();
        data["from"] = input.GetProperty("fromVersion").GetString();
        return data;
    }
}
