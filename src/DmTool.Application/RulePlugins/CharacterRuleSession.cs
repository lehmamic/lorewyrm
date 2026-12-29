using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

public sealed class CharacterRuleSession
{
    public const int MaxRounds = 8;

    private readonly IRuleEngine _engine;
    private readonly RulePlugin _plugin;
    private readonly LoadOpenEntries _loadOpen;
    private readonly Func<CancellationToken, Task<EntryReplacements>> _loadReplacements;
    private readonly PluginPackEntrySource _pack;
    private readonly Dictionary<string, JsonElement?> _known = new(StringComparer.Ordinal);
    private readonly Dictionary<CompendiumEntryId, UsedEntry> _usedEntries = [];
    private readonly Dictionary<string, EntryReading> _lockedEntries = new(StringComparer.Ordinal);

    internal CharacterRuleSession(
        IRuleEngine engine,
        RulePlugin plugin,
        LoadOpenEntries loadOpen,
        Func<CancellationToken, Task<EntryReplacements>> loadReplacements)
    {
        _loadReplacements = loadReplacements;
        _engine = engine;
        _plugin = plugin;
        _loadOpen = loadOpen;
        _pack = PluginPackEntrySource.Of(plugin);
    }

    internal delegate Task<LoadedRuleEntries> LoadOpenEntries(
        IReadOnlyCollection<string> ids, CancellationToken cancellationToken);

    public IReadOnlyDictionary<CompendiumEntryId, UsedEntry> UsedEntries => _usedEntries;

    public IReadOnlyCollection<ContentPackId> UsedPacks =>
    [
        .. _usedEntries.Values.Select(entry => entry.PackId)
            .Concat(_usedEntries.Values.Select(entry => entry.CompletedBy).OfType<ContentPackId>())
            .Distinct(),
    ];

    public IReadOnlyCollection<string> LockedEntries => _lockedEntries.Keys;

    public IReadOnlyCollection<string> RequestedEntries => _known.Keys;

    public async Task<RuleResultResponse> InvokeAsync(
        string operation,
        (string Definition, JsonElement Value) input,
        string outputDefinition,
        int seed,
        string locale,
        CancellationToken cancellationToken)
    {
        var replacements = await _loadReplacements(cancellationToken);
        input = (input.Definition, replacements.InJson(input.Value));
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

            await LoadAsync(entries.Missed, replacements, cancellationToken);
        }

        throw new RuleEngineException(
            RuleEngineFailure.MissingEntry,
            _plugin.ToScript(),
            operation,
            $"still asked for new entries after {MaxRounds} rounds.");
    }

    internal async Task<JsonElement?> FindEntryAsync(string id, CancellationToken cancellationToken)
    {
        if (!_known.ContainsKey(id))
        {
            await LoadAsync([id], await _loadReplacements(cancellationToken), cancellationToken);
        }

        return _known[id];
    }

    internal string? LockedNameOf(string id, string locale) => _lockedEntries.GetValueOrDefault(id)?.NameIn(locale);

    internal async Task LoadAllAsync(IReadOnlyCollection<string> ids, CancellationToken cancellationToken)
    {
        string[] missing = [.. ids.Where(id => !_known.ContainsKey(id)).Distinct(StringComparer.Ordinal)];
        if (missing.Length > 0)
        {
            await LoadAsync(missing, await _loadReplacements(cancellationToken), cancellationToken);
        }
    }

    private async Task LoadAsync(
        IReadOnlyCollection<string> ids, EntryReplacements replacements, CancellationToken cancellationToken)
    {
        var (open, locked) = await _loadOpen(ids, cancellationToken);
        foreach (var (id, reading) in locked)
        {
            _lockedEntries[id] = reading;
        }

        foreach (var id in ids)
        {
            if (open.TryGetValue(id, out var found))
            {
                _known[id] = found.Entry;
                _usedEntries[found.Id] = found.Used;
            }
            else
            {
                _known[id] = _pack.Find(replacements.InId(id)) is { } packed ? replacements.InJson(packed) : null;
            }
        }
    }
}
