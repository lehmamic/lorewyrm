using System.Text.Json;

namespace DmTool.Application.Abstractions.RuleEngine;

public interface IRuleEngine
{
    Task<JsonElement> InvokeAsync(
        RulePluginScript plugin,
        IRuleEntrySource entries,
        string operation,
        JsonElement input,
        int seed,
        string locale,
        CancellationToken cancellationToken);

    Task WarmUpAsync(IEnumerable<RulePluginScript> plugins, CancellationToken cancellationToken);
}
