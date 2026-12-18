using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

public sealed class CharacterRuleSession
{
    public const int MaxRounds = 8;

    private readonly IRuleEngine _engine;
    private readonly RulePlugin _plugin;
    private readonly LoadOpenEntries _loadOpen;
    private readonly PluginPackEntrySource _pack;
    private readonly Dictionary<string, JsonElement?> _known = new(StringComparer.Ordinal);

    internal CharacterRuleSession(IRuleEngine engine, RulePlugin plugin, LoadOpenEntries loadOpen)
    {
        _engine = engine;
        _plugin = plugin;
        _loadOpen = loadOpen;
        _pack = PluginPackEntrySource.Parse(plugin.Pack);
    }

    internal delegate Task<IReadOnlyDictionary<string, JsonElement>> LoadOpenEntries(
        IReadOnlyCollection<string> ids, CancellationToken cancellationToken);

    public async Task<RuleResultResponse> InvokeAsync(
        string operation,
        (string Definition, JsonElement Value) input,
        string outputDefinition,
        int seed,
        string locale,
        CancellationToken cancellationToken)
    {
        for (var round = 0; round < MaxRounds; round++)
        {
            var entries = new RecordingRuleEntrySource(_known, _pack);
            RuleResultResponse? result = null;
            try
            {
                result = await _engine.InvokeAsync(
                    _plugin, entries, operation, input, outputDefinition, seed, locale, cancellationToken);
            }
            catch (RuleEngineException exception) when (
                entries.Missed.Count > 0
                && exception.Failure is RuleEngineFailure.ScriptError or RuleEngineFailure.MissingEntry)
            {
            }

            if (entries.Missed.Count == 0)
            {
                return result!;
            }

            await LoadAsync(entries.Missed, cancellationToken);
        }

        throw new RuleEngineException(
            RuleEngineFailure.MissingEntry,
            _plugin.ToScript().Id,
            operation,
            $"still asked for new entries after {MaxRounds} rounds.");
    }

    private async Task LoadAsync(IReadOnlyCollection<string> ids, CancellationToken cancellationToken)
    {
        var open = await _loadOpen(ids, cancellationToken);
        foreach (var id in ids)
        {
            _known[id] = open.TryGetValue(id, out var entry) ? entry : _pack.Find(id);
        }
    }
}
