using System.Text.Json;

namespace DmTool.Application.Abstractions.RuleEngine;

public interface IRuleEngine
{
    Task<JsonElement> DeriveStatsAsync(
        RulePlugin plugin, IRuleEntrySource entries, JsonElement character, CancellationToken cancellationToken);

    Task<JsonElement> ResolveRollAsync(
        RulePlugin plugin, IRuleEntrySource entries, JsonElement request, int seed, CancellationToken cancellationToken);
}
