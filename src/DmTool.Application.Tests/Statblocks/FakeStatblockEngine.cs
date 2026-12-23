using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Application.Tests.Statblocks;

internal sealed class FakeStatblockEngine : IRuleEngine
{
    public List<(string Operation, JsonElement Input)> Calls { get; } = [];

    public string? Asks { get; set; }

    public JsonElement? LastSeen { get; private set; }

    public Task<bool> HasHookAsync(RulePluginScript plugin, string operation, CancellationToken cancellationToken) =>
        Task.FromResult(false);

    public Task WarmUpAsync(IEnumerable<RulePluginScript> plugins, CancellationToken cancellationToken) =>
        Task.CompletedTask;

    public Task<JsonElement> InvokeAsync(
        RulePluginScript plugin,
        IRuleEntrySource entries,
        string operation,
        JsonElement input,
        int seed,
        string locale,
        CancellationToken cancellationToken)
    {
        LastSeen = Asks is null ? null : entries.Find(Asks);
        Calls.Add((operation, input.Clone()));
        var data = input.TryGetProperty("data", out var values) ? JsonNode.Parse(values.GetRawText())!.AsObject() : [];

        var result = operation switch
        {
            PluginOperation.ReadStatblock => new JsonObject
            {
                ["ac"] = data["ac"]?.DeepClone(),
                ["cr"] = data["cr"]?.DeepClone(),
                ["traits"] = input.GetProperty("description").GetString(),
            },
            PluginOperation.DescribeStatblock => new JsonObject
            {
                ["summary"] = $"CR {data["cr"]} ({locale})",
                ["facts"] = new JsonArray(),
                ["scores"] = new JsonArray(),
                ["sections"] = new JsonArray(),
                ["values"] = new JsonObject(),
            },
            PluginOperation.Difficulty => new JsonObject { ["rating"] = "low", ["value"] = 100 },
            _ => throw new NotSupportedException(operation),
        };
        return Task.FromResult(JsonSerializer.SerializeToElement(result));
    }
}
