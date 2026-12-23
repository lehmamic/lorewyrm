using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Application.Tests.Encounters;

internal sealed class FakeDifficultyEngine : IRuleEngine
{
    public List<JsonElement> Requests { get; } = [];

    public RuleEngineFailure? FailureWithOpponents { get; set; }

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
        Requests.Add(input.Clone());

        return FailureWithOpponents is { } failure && input.GetProperty("opponents").GetArrayLength() > 0
            ? throw new RuleEngineException(failure, plugin.Id, operation, "boom")
            : Task.FromResult(JsonSerializer.SerializeToElement(new { rating = "low", value = 100 }));
    }
}
