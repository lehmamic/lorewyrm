using System.Text.Json;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

internal sealed class OfferedEntries(
    CharacterOptions options, RuleSystemId systemId, RulePlugin plugin, SourceAccess access, CharacterRuleSession session)
{
    private readonly Dictionary<string, IReadOnlyList<JsonElement>> _found = new(StringComparer.Ordinal);

    public async Task<IReadOnlyList<JsonElement>> FindAsync(JsonElement? filter, CancellationToken cancellationToken)
    {
        // The compendium does not change during one call, only what can be taken of it does
        var key = filter?.GetRawText() ?? string.Empty;
        if (!_found.TryGetValue(key, out var found))
        {
            _found[key] = found = await SearchAsync(filter, cancellationToken);
        }

        return found;
    }

    public async Task<IReadOnlyList<string>> IdsAsync(JsonElement filter, CancellationToken cancellationToken) =>
        [.. (await FindAsync(filter, cancellationToken)).Select(IdOf).Order(StringComparer.Ordinal)];

    private async Task<IReadOnlyList<JsonElement>> SearchAsync(JsonElement? filter, CancellationToken cancellationToken)
    {
        var (parsed, open) = await options.OfferedIdsAsync(filter, systemId, plugin, access, cancellationToken);
        await session.LoadAllAsync(open, cancellationToken);

        var offered = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var id in open)
        {
            if (await session.FindEntryAsync(id, cancellationToken) is { } entry && Matches(parsed, entry))
            {
                offered[IdOf(entry)] = entry;
            }
        }

        return [.. offered.Values];
    }

    private static string IdOf(JsonElement entry) => entry.GetProperty("id").GetString()!;

    private static bool Matches(PluginEntryFilter filter, JsonElement entry) =>
        filter.Matches(IdOf(entry), entry.GetProperty("type").GetString()!, PluginTexts.Strings(entry, "tags"));
}
