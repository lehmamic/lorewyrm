using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

internal sealed class AskingRuleEngine : IRuleEngine
{
    private readonly List<string> _asked = [];
    private readonly List<string> _required = [];

    public int Calls { get; private set; }

    public bool AsksForever { get; set; }

    public RuleEngineFailure? FailsWith { get; set; }

    public Dictionary<string, JsonElement?> LastSeen { get; } = new(StringComparer.Ordinal);

    public void Asks(params string[] ids) => _asked.AddRange(ids);

    public void Requires(params string[] ids) => _required.AddRange(ids);

    public Task<JsonElement> InvokeAsync(
        RulePluginScript plugin,
        IRuleEntrySource entries,
        string operation,
        JsonElement input,
        int seed,
        string locale,
        CancellationToken cancellationToken)
    {
        Calls++;
        foreach (var id in _asked)
        {
            LastSeen[id] = entries.Find(id);
        }

        if (AsksForever)
        {
            entries.Find($"dnd-2024:feature:step-{Calls}");
        }

        if (FailsWith is { } failure)
        {
            throw new RuleEngineException(failure, plugin.Id, operation, "stopped.");
        }

        foreach (var id in _required)
        {
            LastSeen[id] = entries.Find(id)
                ?? throw new RuleEngineException(RuleEngineFailure.ScriptError, plugin.Id, operation, $"Unknown entry {id}");
        }

        return Task.FromResult(ParseJson("""{"values":{}}"""));
    }

    public Task<bool> HasHookAsync(RulePluginScript plugin, string operation, CancellationToken cancellationToken) =>
        Task.FromResult(false);

    public Task WarmUpAsync(IEnumerable<RulePluginScript> plugins, CancellationToken cancellationToken) => Task.CompletedTask;
}
