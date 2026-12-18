using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Application.RulePlugins;

internal sealed class RecordingRuleEntrySource(IReadOnlyDictionary<string, JsonElement?> known, IRuleEntrySource pack)
    : IRuleEntrySource
{
    private readonly HashSet<string> _missed = new(StringComparer.Ordinal);

    public IReadOnlyCollection<string> Missed => _missed;

    public JsonElement? Find(string id)
    {
        if (known.TryGetValue(id, out var entry))
        {
            return entry;
        }

        _missed.Add(id);
        return pack.Find(id);
    }
}
